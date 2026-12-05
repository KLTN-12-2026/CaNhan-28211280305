import type { Socket } from "socket.io-client";
import { create } from "zustand";

export interface CallPeer {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
}

export interface AudioCall {
  callId: string;
  conversationId: string;
  kind: "audio" | "video";
  peer: CallPeer;
  direction: "incoming" | "outgoing";
  status: "incoming" | "calling" | "connecting" | "active";
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  remoteStream: MediaStream | null;
  peerConnection: RTCPeerConnection | null;
  pendingCandidates: RTCIceCandidateInit[];
  isMuted: boolean;
  isCameraEnabled: boolean;
}

interface AudioCallState {
  call: AudioCall | null;
  startCall: (
    socket: Socket,
    conversationId: string,
    peer: CallPeer,
    kind: AudioCall["kind"],
  ) => Promise<void>;
  receiveInvite: (payload: {
    callId: string;
    conversationId: string;
    kind: AudioCall["kind"];
    from: CallPeer;
  }, socket: Socket) => void;
  acceptCall: (socket: Socket) => Promise<void>;
  rejectCall: (socket: Socket) => void;
  receiveAccepted: (socket: Socket, callId: string) => Promise<void>;
  receiveOffer: (
    socket: Socket,
    payload: { callId: string; offer: RTCSessionDescriptionInit },
  ) => Promise<void>;
  receiveAnswer: (payload: {
    callId: string;
    answer: RTCSessionDescriptionInit;
  }) => Promise<void>;
  receiveCandidate: (payload: {
    callId: string;
    candidate: RTCIceCandidateInit;
  }) => Promise<void>;
  setRemoteEnded: (callId: string) => void;
  endCall: (socket: Socket, notifyPeer?: boolean) => void;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
}

const rtcConfiguration: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

const stopCall = (call: AudioCall | null) => {
  if (!call) return;
  call.peerConnection?.close();
  call.localStream?.getTracks().forEach((track) => track.stop());
  call.screenStream?.getTracks().forEach((track) => track.stop());
  call.remoteStream?.getTracks().forEach((track) => track.stop());
};

const addPendingCandidates = async (call: AudioCall) => {
  if (!call.peerConnection?.remoteDescription) return;
  for (const candidate of call.pendingCandidates) {
    await call.peerConnection.addIceCandidate(candidate);
  }
  useAudioCallStore.setState((state) =>
    state.call?.callId === call.callId
      ? { call: { ...state.call, pendingCandidates: [] } }
      : state,
  );
};

const createPeerConnection = (
  socket: Socket,
  call: AudioCall,
): RTCPeerConnection => {
  const peerConnection = new RTCPeerConnection(rtcConfiguration);
  const localStream = call.localStream;
  if (localStream) {
    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });
  }
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("call:ice-candidate", {
        callId: call.callId,
        conversationId: call.conversationId,
        candidate: event.candidate.toJSON(),
      });
    }
  };
  peerConnection.ontrack = (event) => {
    const remoteStream = event.streams[0];
    if (remoteStream) {
      useAudioCallStore.setState((state) =>
        state.call?.callId === call.callId
          ? { call: { ...state.call, remoteStream, status: "active" } }
          : state,
      );
    }
  };
  peerConnection.onconnectionstatechange = () => {
    if (peerConnection.connectionState === "connected") {
      socket.emit("call:connected", {
        callId: call.callId,
        conversationId: call.conversationId,
      });
      useAudioCallStore.setState((state) =>
        state.call?.callId === call.callId
          ? { call: { ...state.call, status: "active" } }
          : state,
      );
    } else if (peerConnection.connectionState === "failed") {
      socket.emit("call:end", {
        callId: call.callId,
        conversationId: call.conversationId,
      });
      useAudioCallStore.getState().setRemoteEnded(call.callId);
    }
  };
  return peerConnection;
};

export const useAudioCallStore = create<AudioCallState>((set, get) => ({
  call: null,

  startCall: async (socket, conversationId, peer, kind) => {
    if (get().call) return;
    const callId = crypto.randomUUID();
    const call: AudioCall = {
      callId,
      conversationId,
      kind,
      peer,
      direction: "outgoing",
      status: "calling",
      localStream: null,
      screenStream: null,
      remoteStream: null,
      peerConnection: null,
      pendingCandidates: [],
      isMuted: false,
      isCameraEnabled: true,
    };
    set({ call });
    try {
      const localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: kind === "video",
      });
      if (get().call?.callId !== callId) {
        localStream.getTracks().forEach((track) => track.stop());
        return;
      }
      set({ call: { ...call, localStream } });
      socket.emit("call:invite", { callId, conversationId, kind });
    } catch (error) {
      if (get().call?.callId === callId) set({ call: null });
      throw error;
    }
  },

  receiveInvite: ({ callId, conversationId, kind, from }, socket) => {
    if (kind !== "audio" && kind !== "video") return;
    if (get().call) {
      socket.emit("call:reject", { callId, conversationId });
      return;
    }
    set({
      call: {
        callId,
        conversationId,
        kind,
        peer: from,
        direction: "incoming",
        status: "incoming",
        localStream: null,
        screenStream: null,
        remoteStream: null,
        peerConnection: null,
        pendingCandidates: [],
        isMuted: false,
        isCameraEnabled: true,
      },
    });
  },

  acceptCall: async (socket) => {
    const call = get().call;
    if (!call || call.status !== "incoming") return;
    try {
      const localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.kind === "video",
      });
      if (get().call?.callId !== call.callId) {
        localStream.getTracks().forEach((track) => track.stop());
        return;
      }
      const updatedCall = {
        ...call,
        localStream,
        screenStream: null,
        status: "connecting" as const,
      };
      updatedCall.peerConnection = createPeerConnection(socket, updatedCall);
      set({ call: updatedCall });
      socket.emit("call:accept", {
        callId: call.callId,
        conversationId: call.conversationId,
        kind: call.kind,
      });
    } catch (error) {
      if (get().call?.callId === call.callId) {
        socket.emit("call:reject", {
          callId: call.callId,
          conversationId: call.conversationId,
        });
        set({ call: null });
      }
      throw error;
    }
  },

  rejectCall: (socket) => {
    const call = get().call;
    if (!call) return;
    socket.emit("call:reject", {
      callId: call.callId,
      conversationId: call.conversationId,
    });
    stopCall(call);
    set({ call: null });
  },

  receiveAccepted: async (socket, callId) => {
    const call = get().call;
    if (!call || call.callId !== callId || call.direction !== "outgoing") return;
    try {
      const peerConnection = createPeerConnection(socket, call);
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      set({ call: { ...call, peerConnection, status: "connecting" } });
      socket.emit("call:offer", {
        callId: call.callId,
        conversationId: call.conversationId,
        offer,
      });
    } catch (error) {
      get().endCall(socket);
      throw error;
    }
  },

  receiveOffer: async (socket, { callId, offer }) => {
    const call = get().call;
    if (!call || call.callId !== callId || call.direction !== "incoming") return;
    try {
      const peerConnection = call.peerConnection;
      if (!peerConnection) return;
      await peerConnection.setRemoteDescription(offer);
      await addPendingCandidates({ ...call, peerConnection });
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      socket.emit("call:answer", {
        callId: call.callId,
        conversationId: call.conversationId,
        answer,
      });
    } catch (error) {
      get().endCall(socket);
      throw error;
    }
  },

  receiveAnswer: async ({ callId, answer }) => {
    const call = get().call;
    if (!call || call.callId !== callId || !call.peerConnection) return;
    await call.peerConnection.setRemoteDescription(answer);
    await addPendingCandidates(call);
  },

  receiveCandidate: async ({ callId, candidate }) => {
    const call = get().call;
    if (!call || call.callId !== callId || !call.peerConnection) return;
    if (!call.peerConnection.remoteDescription) {
      set({
        call: {
          ...call,
          pendingCandidates: [...call.pendingCandidates, candidate],
        },
      });
      return;
    }
    await call.peerConnection.addIceCandidate(candidate);
  },

  setRemoteEnded: (callId) => {
    const call = get().call;
    if (call?.callId !== callId) return;
    stopCall(call);
    set({ call: null });
  },

  endCall: (socket, notifyPeer = true) => {
    const call = get().call;
    if (!call) return;
    if (notifyPeer) {
      socket.emit("call:end", {
        callId: call.callId,
        conversationId: call.conversationId,
      });
    }
    stopCall(call);
    set({ call: null });
  },

  startScreenShare: async () => {
    const call = get().call;
    if (
      !call ||
      call.kind !== "video" ||
      call.status !== "active" ||
      !call.localStream ||
      !call.peerConnection ||
      call.screenStream
    ) {
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Trình duyệt không hỗ trợ chia sẻ màn hình");
    }

    const screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
    });
    const activeCall = get().call;
    if (
      !activeCall ||
      activeCall.callId !== call.callId ||
      call.peerConnection.connectionState === "closed"
    ) {
      screenStream.getTracks().forEach((track) => track.stop());
      return;
    }

    const screenTrack = screenStream.getVideoTracks()[0];
    const cameraTrack = call.localStream.getVideoTracks()[0];
    const videoSender = call.peerConnection
      .getSenders()
      .find((sender) => sender.track?.kind === "video");

    if (!screenTrack || !cameraTrack || !videoSender) {
      screenStream.getTracks().forEach((track) => track.stop());
      throw new Error("Không tìm thấy luồng video để chia sẻ màn hình");
    }

    try {
      await videoSender.replaceTrack(screenTrack);
    } catch (error) {
      screenStream.getTracks().forEach((track) => track.stop());
      throw error;
    }

    const latestCall = get().call;
    if (!latestCall || latestCall.callId !== call.callId) {
      await videoSender.replaceTrack(cameraTrack).catch((error) => {
        console.error(
          "Không thể khôi phục camera sau khi cuộc gọi kết thúc:",
          error,
        );
      });
      screenStream.getTracks().forEach((track) => track.stop());
      return;
    }
    if (screenTrack.readyState === "ended") {
      screenStream.getTracks().forEach((track) => track.stop());
      await videoSender.replaceTrack(cameraTrack);
      throw new Error("Luồng chia sẻ màn hình đã kết thúc");
    }

    screenTrack.onended = () => {
      get()
        .stopScreenShare()
        .catch((error) => {
          console.error("Không thể dừng chia sẻ màn hình:", error);
        });
    };
    set({
      call: {
        ...latestCall,
        screenStream,
      },
    });
  },

  stopScreenShare: async () => {
    const call = get().call;
    if (!call?.screenStream) return;

    const screenTrack = call.screenStream.getVideoTracks()[0];
    const cameraTrack = call.localStream?.getVideoTracks()[0];
    const videoSender = call.peerConnection
      ?.getSenders()
      .find((sender) => sender.track === screenTrack);

    if (call.peerConnection?.connectionState !== "closed") {
      if (!videoSender || !cameraTrack) {
        throw new Error("Không thể khôi phục luồng camera");
      }
      await videoSender.replaceTrack(cameraTrack);
    }

    call.screenStream.getTracks().forEach((track) => track.stop());
    const activeCall = get().call;
    if (activeCall?.callId === call.callId) {
      set({
        call: {
          ...activeCall,
          screenStream: null,
        },
      });
    }
  },

  toggleMute: () => {
    const call = get().call;
    if (!call?.localStream) return;
    const isMuted = !call.isMuted;
    call.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !isMuted;
    });
    set({ call: { ...call, isMuted } });
  },

  toggleCamera: () => {
    const call = get().call;
    if (!call?.localStream || call.kind !== "video") return;
    const isCameraEnabled = !call.isCameraEnabled;
    call.localStream.getVideoTracks().forEach((track) => {
      track.enabled = isCameraEnabled;
    });
    set({ call: { ...call, isCameraEnabled } });
  },
}));
