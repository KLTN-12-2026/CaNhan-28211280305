import { useChatStore } from "@/stores/useChatStore";
import { Button } from "../ui/button";
import { Sparkles } from "lucide-react";

interface SmartReplySuggestionsProps {
  onSelect: (reply: string) => void;
}

const SmartReplySuggestions = ({ onSelect }: SmartReplySuggestionsProps) => {
  const { smartReplies, clearSmartReplies } = useChatStore();

  if (smartReplies.length === 0) return null;

  return (
    <div className="flex items-center gap-2 p-2 overflow-x-auto pb-4">
      <div className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
        <Sparkles className="size-3 text-purple-500" />
        AI Suggestions:
      </div>
      {smartReplies.map((reply, index) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          className="h-7 text-xs rounded-full bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40"
          onClick={() => {
            onSelect(reply);
            clearSmartReplies();
          }}
        >
          {reply}
        </Button>
      ))}
    </div>
  );
};

export default SmartReplySuggestions;
