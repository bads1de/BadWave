import useAuthModal from "@/hooks/auth/useAuthModal";
import { useUser } from "@/hooks/auth/useUser";
import useLikeStatus from "@/hooks/data/useLikeStatus";
import useLikeMutation from "@/hooks/data/useLikeMutation";
import { Heart } from "lucide-react";
import { memo } from "react";

interface LikeButtonProps {
  songId: string;
  songType: "regular";
  size?: number;
  showText?: boolean;
}

const LikeButton: React.FC<LikeButtonProps> = memo(
  ({ songId, size, showText = false }) => {
    const { user } = useUser();
    const openAuthModal = useAuthModal((state) => state.onOpen);

    // いいね状態を取得
    const { isLiked } = useLikeStatus(songId, user?.id);

    // いいね操作のミューテーション
    const likeMutation = useLikeMutation(songId, user?.id);



    // いいねボタンのクリックハンドラー
    const handleLike = () => {
      if (!user) {
        return openAuthModal();
      }

      likeMutation.mutate(isLiked);
    };

    return (
      <button
        onClick={handleLike}
        className="text-theme-500/60 cursor-pointer hover:text-white transition-all duration-500 drop-shadow-[0_0_5px_rgba(var(--theme-500),0.5)] font-mono uppercase tracking-widest cyber-glitch outline-none group"
        aria-label={isLiked ? "Remove like" : "Add like"}
        disabled={likeMutation.isPending}
      >
        <div className="flex items-center gap-2">
          <Heart
            className={isLiked ? "text-theme-500 animate-pulse" : "text-theme-500/40 group-hover:text-theme-500"}
            fill={isLiked ? "currentColor" : "none"}
            size={size || 22}
          />
          {showText && (
            <span className="text-[10px] font-black">
              {isLiked ? "// AFFINITY_SYNCED" : "// INITIALIZE_SYNC"}
            </span>
          )}
        </div>
      </button>
    );
  }
);

// 表示名を設定
LikeButton.displayName = "LikeButton";

export default LikeButton;
