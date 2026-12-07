import { Bookmark } from "lucide-react";
import { useState } from "react";
import { api } from "../../services/api";
import type { Article } from "../../types";

type BookmarkState = { bookmarked: boolean; bookmarksCount: number };

export default function ArticleBookmarkControl({
	article,
	enabled,
	onUpdated,
	onError,
	appearance = "default",
	showCount = false,
}: {
	article: Article;
	enabled: boolean;
	onUpdated: (state: BookmarkState) => void;
	onError: (message: string) => void;
	appearance?: "default" | "feed-card";
	showCount?: boolean;
}) {
	const [pending, setPending] = useState(false);
	const saved = article.bookmarked ?? false;
	const count = article.bookmarksCount ?? 0;
	return (
		<button
			type="button"
			disabled={!enabled || pending}
			aria-pressed={saved}
			aria-busy={pending}
			aria-label={`${saved ? "Убрать из сохранённого" : "Сохранить пост"}, ${count}`}
			title={
				appearance === "feed-card"
					? `${saved ? "Убрать из сохранённого" : "Сохранить пост"} · Сохранений: ${count}`
					: saved
						? "Убрать из сохранённого"
						: "Сохранить пост"
			}
			onClick={async () => {
				if (pending) return;
				setPending(true);
				onError("");
				onUpdated({ bookmarked: !saved, bookmarksCount: Math.max(0, count + (saved ? -1 : 1)) });
				try {
					onUpdated(await api.setArticleBookmark(article.id, !saved));
				} catch {
					onUpdated({ bookmarked: saved, bookmarksCount: count });
					onError("Не удалось изменить сохранение. Попробуйте ещё раз.");
				} finally {
					setPending(false);
				}
			}}
			className={`${appearance === "feed-card" ? "feed-post__metric feed-post__bookmark hover:bg-north-100" : `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-1.5 text-sm tabular-nums transition-colors disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${saved ? "text-sky-700 hover:bg-sky-50" : "text-north-500 hover:bg-north-100 hover:text-north-800"}`} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600`}
		>
			<Bookmark
				size={appearance === "feed-card" ? 18 : 19}
				strokeWidth={appearance === "feed-card" ? 1.8 : 2}
				fill={saved ? "currentColor" : "none"}
				aria-hidden="true"
			/>
			<span className={appearance === "feed-card" && !showCount ? "sr-only" : undefined}>
				{count.toLocaleString("ru-RU")}
			</span>
		</button>
	);
}
