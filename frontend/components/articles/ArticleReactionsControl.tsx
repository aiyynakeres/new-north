import { SmilePlus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../services/api";
import type { Article, User } from "../../types";
import { groupReactionsByEmoji, userHasReaction } from "../../utils/reactions";
import { useToast } from "../ui/ToastProvider";

export const QUICK_EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🔥", "👏", "🙏"];
export const MORE_EMOJIS = [
	"💯",
	"✨",
	"🥰",
	"😍",
	"🤔",
	"🎉",
	"💪",
	"🙌",
	"✅",
	"👀",
	"💜",
	"🧡",
	"🤝",
	"☀️",
	"🌟",
];

type Props = {
	article: Article;
	users: User[];
	currentUser: User | null;
	onUpdated?: (article: Article) => void;
	richHover?: boolean;
	appearance?: "default" | "feed-card";
};

export default function ArticleReactionsControl({
	article,
	users,
	currentUser,
	onUpdated,
	appearance = "default",
}: Props) {
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [position, setPosition] = useState({ top: 0, left: 0 });
	const trigger = useRef<HTMLButtonElement>(null);
	const picker = useRef<HTMLDivElement>(null);
	const pickerId = useId();
	const toast = useToast();
	const groups = useMemo(() => groupReactionsByEmoji(article.reactions), [article.reactions]);
	const canReact = !!currentUser && !!onUpdated;
	const isFeedCard = appearance === "feed-card";

	useEffect(() => {
		if (!open) return;
		picker.current?.querySelector<HTMLButtonElement>("button")?.focus();
		const close = () => setOpen(false);
		const keydown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setOpen(false);
				trigger.current?.focus();
			}
		};
		window.addEventListener("keydown", keydown);
		window.addEventListener("resize", close);
		window.addEventListener("scroll", close, true);
		return () => {
			window.removeEventListener("keydown", keydown);
			window.removeEventListener("resize", close);
			window.removeEventListener("scroll", close, true);
		};
	}, [open]);

	const react = async (emoji: string) => {
		if (!currentUser || !onUpdated || pending) return;
		const wasSelected = userHasReaction(article.reactions, currentUser.id, emoji);
		setPending(true);
		setError("");
		setOpen(false);
		trigger.current?.focus();
		try {
			onUpdated(await api.toggleArticleReaction(article.id, currentUser.id, emoji));
			toast.success(wasSelected ? "Реакция убрана" : "Реакция добавлена");
		} catch {
			const message = "Не удалось добавить реакцию. Попробуйте ещё раз.";
			setError(message);
			toast.error(message);
		} finally {
			setPending(false);
		}
	};

	if (!canReact && groups.length === 0) return null;
	return (
		<div className="min-w-0 space-y-2">
			<fieldset
				className={`flex min-w-0 flex-wrap items-center ${isFeedCard ? "gap-1.5" : "gap-2"}`}
			>
				<legend className="sr-only">Реакции к публикации</legend>
				{groups.map(({ emoji, userIds }) => {
					const selected =
						!!currentUser && userHasReaction(article.reactions, currentUser.id, emoji);
					const names = userIds
						.map((id) => users.find((user) => user.id === id)?.fullName ?? "Участник")
						.join(", ");
					return (
						<button
							key={emoji}
							type="button"
							disabled={!canReact || pending}
							onClick={() => void react(emoji)}
							aria-pressed={selected}
							aria-label={`${selected ? "Убрать" : "Добавить"} реакцию ${emoji}, ${userIds.length}`}
							title={`${emoji}: ${names}`}
							className={`${isFeedCard ? "feed-post__reaction" : `inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm tabular-nums transition-colors ${selected ? "border-sky-300 bg-sky-50 text-sky-800" : "border-north-200 bg-white text-north-600 enabled:hover:border-north-400 enabled:hover:bg-north-50"}`} disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2`}
						>
							<span className={isFeedCard ? "feed-post__reaction-pill" : "contents"}>
								<span
									className={isFeedCard ? "feed-post__emoji" : "text-sm leading-none"}
									aria-hidden="true"
								>
									{emoji}
								</span>
								<span>{userIds.length}</span>
							</span>
						</button>
					);
				})}
				{canReact && (
					<button
						ref={trigger}
						type="button"
						disabled={pending}
						aria-label="Добавить реакцию"
						aria-haspopup="dialog"
						aria-expanded={open}
						aria-controls={open ? pickerId : undefined}
						onClick={() => {
							const rect = trigger.current?.getBoundingClientRect();
							if (!rect) return;
							setPosition({
								left: Math.max(8, Math.min(rect.left, window.innerWidth - 272)),
								top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 290)),
							});
							setOpen(!open);
						}}
						className={`${isFeedCard ? "feed-post__reaction" : "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-north-200 text-north-500 transition-colors hover:border-north-400 hover:bg-north-50"} disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2`}
					>
						<span
							className={
								isFeedCard ? "feed-post__reaction-pill feed-post__reaction-pill--add" : "contents"
							}
						>
							<SmilePlus
								size={isFeedCard ? 16 : 18}
								strokeWidth={isFeedCard ? 1.6 : 2}
								aria-hidden="true"
							/>
						</span>
					</button>
				)}
			</fieldset>
			{error && (
				<p role="alert" className="text-sm text-red-700">
					{error}
				</p>
			)}
			{open &&
				createPortal(
					<>
						<button
							type="button"
							tabIndex={-1}
							className="fixed inset-0 z-[60] cursor-default"
							aria-label="Закрыть выбор реакции"
							onClick={() => {
								setOpen(false);
								trigger.current?.focus();
							}}
						/>
						<div
							id={pickerId}
							ref={picker}
							role="dialog"
							aria-label="Выбрать реакцию"
							style={position}
							className="fixed z-[70] w-[264px] max-w-[calc(100vw-16px)] rounded-2xl border border-north-200 bg-white p-3 shadow-xl"
							onBlur={(event) => {
								if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
							}}
						>
							<p className="mb-2 text-sm font-medium text-north-700">Ваша реакция</p>
							<div className="grid grid-cols-5 gap-1">
								{[...QUICK_EMOJIS, ...MORE_EMOJIS].map((emoji) => (
									<button
										key={emoji}
										type="button"
										aria-label={`Реакция ${emoji}`}
										aria-pressed={
											!!currentUser && userHasReaction(article.reactions, currentUser.id, emoji)
										}
										onClick={() => void react(emoji)}
										className="flex h-11 w-11 items-center justify-center rounded-lg text-xl hover:bg-north-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
									>
										{emoji}
									</button>
								))}
							</div>
						</div>
					</>,
					document.body,
				)}
		</div>
	);
}
