import { Loader2, Save, Upload, UserMinus, UserPlus, X } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import FeedPost from "../components/feed/FeedPost";
import MemberDetails from "../components/profile/MemberDetails";
import ProfileEditor, { PROFILE_FORM_ID } from "../components/profile/ProfileEditor";
import { ProfileStats } from "../components/profile/ProfileSummary";
import Button from "../components/ui/Button";
import InfiniteScrollSentinel from "../components/ui/InfiniteScrollSentinel";
import { useToast } from "../components/ui/ToastProvider";
import { useInfiniteArticles } from "../hooks/useInfiniteArticles";
import { api } from "../services/api";
import type { Community, RegisterInput, User as UserType } from "../types";
import { getUserHandle } from "../utils/profile";

type Props = {
	currentUser: UserType | null;
	onUserUpdated: (user: UserType) => void;
};

const Profile: React.FC<Props> = ({ currentUser, onUserUpdated }) => {
	const { id } = useParams<{ id: string }>();
	const [user, setUser] = useState<UserType | null>(null);
	const [isEditing, setIsEditing] = useState(false);
	const [editedBanner, setEditedBanner] = useState("");
	const [editedAvatar, setEditedAvatar] = useState("");
	const [isSaving, setIsSaving] = useState(false);
	const [saveError, setSaveError] = useState("");
	const [saved, setSaved] = useState(false);
	const headingRef = useRef<HTMLHeadingElement>(null);
	const imageEditVersion = useRef(0);
	const [pendingImageReads, setPendingImageReads] = useState(0);
	const processingImages = pendingImageReads > 0;
	const [isDragOver, setIsDragOver] = useState(false);
	const [isDragOverAvatar, setIsDragOverAvatar] = useState(false);
	const [userCommunities, setUserCommunities] = useState<Community[]>([]);
	const [isFollowing, setIsFollowing] = useState(false);
	const [allUsers, setAllUsers] = useState<UserType[]>([]);
	const [connectionCount, setConnectionCount] = useState(0);
	const [profileError, setProfileError] = useState("");
	const [followPending, setFollowPending] = useState(false);
	const [followError, setFollowError] = useState("");
	const viewerId = currentUser?.id;
	const toast = useToast();
	useEffect(() => {
		if (saved) headingRef.current?.focus();
	}, [saved]);

	const fetchArticles = useCallback(
		(limit: number, offset: number) =>
			id ? api.getUserArticles(id, limit, offset) : Promise.resolve({ items: [], hasMore: false }),
		[id],
	);
	const {
		articles: userArticles,
		hasMore: articlesHasMore,
		loading: articlesLoading,
		loadMore: loadMoreArticles,
		setArticles: setUserArticles,
	} = useInfiniteArticles(`${id ?? ""}:${currentUser?.id ?? ""}`, fetchArticles);

	useEffect(() => {
		if (!id) return;
		let cancelled = false;
		imageEditVersion.current += 1;
		setPendingImageReads(0);
		setUser(null);
		setProfileError("");
		setFollowError("");
		setFollowPending(false);
		setIsEditing(false);
		setSaveError("");
		setSaved(false);
		(async () => {
			try {
				const [u, communities, allU, connections, following] = await Promise.all([
					api.getUserById(id),
					api.getCommunities(),
					api.getUsers(),
					api.getFollowing(id),
					viewerId && viewerId !== id ? api.isFollowingUser(viewerId, id) : Promise.resolve(false),
				]);
				if (cancelled) return;
				setUser(u);
				setUserCommunities(communities.filter((community) => community.memberIds.includes(u.id)));
				setAllUsers(allU);
				setConnectionCount(connections.length);
				setIsFollowing(following);
				setEditedBanner(u.bannerUrl);
				setEditedAvatar(u.avatarUrl);
			} catch {
				if (!cancelled) setProfileError("Не удалось загрузить профиль участника.");
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [id, viewerId]);

	const readImage = useCallback(
		(file: File | undefined, target: "avatar" | "banner") => {
			if (!file?.type.startsWith("image/")) return;
			const version = imageEditVersion.current;
			setPendingImageReads((count) => count + 1);
			const reader = new FileReader();
			reader.onload = () => {
				if (version !== imageEditVersion.current) return;
				if (target === "avatar") setEditedAvatar(reader.result as string);
				else setEditedBanner(reader.result as string);
			};
			reader.onerror = () => {
				if (version !== imageEditVersion.current) return;
				const message = "Не удалось прочитать фото. Выберите файл ещё раз.";
				setSaveError(message);
				toast.error(message);
			};
			reader.onloadend = () => {
				if (version === imageEditVersion.current) setPendingImageReads((count) => count - 1);
			};
			reader.readAsDataURL(file);
		},
		[toast],
	);

	const handleDrop = (event: React.DragEvent) => {
		event.preventDefault();
		setIsDragOver(false);
		readImage(event.dataTransfer.files[0], "banner");
	};

	const handleBannerFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.currentTarget.value = "";
		readImage(file, "banner");
	};

	const handleAvatarDrop = (event: React.DragEvent) => {
		event.preventDefault();
		setIsDragOverAvatar(false);
		readImage(event.dataTransfer.files[0], "avatar");
	};

	const handleAvatarFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.currentTarget.value = "";
		readImage(file, "avatar");
	};

	const handleSave = async (input: RegisterInput) => {
		if (!user || user.id !== currentUser?.id || isSaving || processingImages) return;
		setIsSaving(true);
		setSaveError("");
		try {
			const updatedUser = await api.saveUser({
				id: user.id,
				...input,
				bannerUrl: editedBanner,
				avatarUrl: editedAvatar,
			});
			setUser(updatedUser);
			setAllUsers((previous) =>
				previous.map((item) => (item.id === updatedUser.id ? updatedUser : item)),
			);
			onUserUpdated(updatedUser);
			setIsEditing(false);
			setSaved(true);
			toast.success("Профиль сохранён");
		} catch (error) {
			const raw = error instanceof Error ? error.message : "";
			const message =
				raw.includes("nickname already exists") || raw.includes("никнейм уже занят")
					? "Этот никнейм уже занят. Выберите другой."
					: raw.includes("user already exists") || raw.includes("Telegram уже")
						? "Этот Telegram уже используется другим участником."
						: "Не удалось сохранить профиль. Ваши изменения остались в форме — попробуйте ещё раз.";
			setSaveError(message);
			toast.error(message);
		} finally {
			setIsSaving(false);
		}
	};

	const handleCancel = () => {
		imageEditVersion.current += 1;
		setPendingImageReads(0);
		setEditedBanner(user?.bannerUrl || "");
		setEditedAvatar(user?.avatarUrl || "");
		setSaveError("");
		setSaved(false);
		setIsDragOver(false);
		setIsDragOverAvatar(false);
		setIsEditing(false);
		requestAnimationFrame(() => headingRef.current?.focus());
	};

	const toggleFollow = async () => {
		if (!currentUser || !user || currentUser.id === user.id || followPending) return;
		setFollowPending(true);
		setFollowError("");
		try {
			if (isFollowing) {
				await api.unfollowUser(currentUser.id, user.id);
				toast.success("Вы отписались от участника");
			} else {
				await api.followUser(currentUser.id, user.id);
				toast.success("Вы подписались на участника");
			}
			setIsFollowing(!isFollowing);
		} catch {
			const message = "Не удалось изменить подписку. Попробуйте ещё раз.";
			setFollowError(message);
			toast.error(message);
		} finally {
			setFollowPending(false);
		}
	};

	if (profileError) {
		return (
			<div className="mx-auto max-w-lg px-4 py-20 text-center">
				<p role="alert" className="mb-4 text-north-700">
					{profileError}
				</p>
				<Button onClick={() => window.location.reload()} className="mx-auto min-h-11">
					Попробовать снова
				</Button>
			</div>
		);
	}

	if (!user)
		return (
			<div role="status" className="flex justify-center gap-3 p-20">
				<span className="sr-only">Загружаем профиль участника</span>
				<Loader2 className="animate-spin text-north-400" />
			</div>
		);

	const isOwnProfile = currentUser?.id === user.id;

	return (
		<div className="mx-auto max-w-4xl px-4 pb-20 pt-6 sm:pt-8">
			<section
				aria-label="Профиль участника"
				className="mb-5 overflow-hidden rounded-2xl border border-north-200 bg-white"
			>
				<div className="h-36 sm:h-52 w-full bg-north-200 relative overflow-hidden group">
					<img
						src={isEditing ? editedBanner : user.bannerUrl}
						alt="Обложка профиля"
						className="w-full h-full object-cover"
					/>
					{isEditing && !isSaving && (
						<button
							type="button"
							className={`absolute inset-0 border-2 border-dashed transition-colors ${
								isDragOver ? "border-north-800 bg-north-50/50" : "border-north-300"
							} flex items-center justify-center cursor-pointer`}
							onDragOver={(e) => {
								e.preventDefault();
								setIsDragOver(true);
							}}
							onDragLeave={() => setIsDragOver(false)}
							onDrop={handleDrop}
							onClick={() => document.getElementById("banner-upload")?.click()}
						>
							<div className="bg-black/50 px-4 py-2 rounded-lg flex items-center gap-2 text-white">
								<Upload size={20} />
								<span>Нажмите или перетащите фото</span>
							</div>
						</button>
					)}
					<input
						type="file"
						id="banner-upload"
						hidden
						accept="image/*"
						onChange={handleBannerFileSelect}
						disabled={isSaving}
					/>
				</div>

				<div className="px-5 pb-6 sm:px-8 sm:pb-8">
					<div className="relative -mt-12 sm:-mt-16 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-4">
						{/* biome-ignore lint/a11y/noStaticElementInteractions: interactive only when editing */}
						<div
							role={isEditing && !isSaving ? "button" : undefined}
							tabIndex={isEditing && !isSaving ? 0 : undefined}
							className={`relative w-20 h-20 min-[375px]:w-24 min-[375px]:h-24 sm:w-32 sm:h-32 shrink-0 rounded-full border-4 border-white shadow-sm overflow-hidden bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-2 ${
								isEditing ? "cursor-pointer group" : ""
							}`}
							onDragOver={
								isEditing
									? (e) => {
											e.preventDefault();
											setIsDragOverAvatar(true);
										}
									: undefined
							}
							onDragLeave={isEditing ? () => setIsDragOverAvatar(false) : undefined}
							onDrop={isEditing && !isSaving ? handleAvatarDrop : undefined}
							onClick={
								isEditing && !isSaving
									? () => document.getElementById("avatar-upload")?.click()
									: undefined
							}
							onKeyDown={
								isEditing && !isSaving
									? (e) => {
											if (e.key === "Enter" || e.key === " ") {
												e.preventDefault();
												document.getElementById("avatar-upload")?.click();
											}
										}
									: undefined
							}
						>
							<img
								src={isEditing ? editedAvatar : user.avatarUrl}
								alt={isEditing ? "Изменить фото профиля" : user.fullName}
								className="w-full h-full object-cover"
							/>
							{isEditing && (
								<>
									<div
										className={`absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity ${isDragOverAvatar ? "opacity-100 bg-black/50" : ""}`}
									>
										<Upload className="text-white" size={24} />
									</div>
									<input
										type="file"
										id="avatar-upload"
										hidden
										accept="image/*"
										onChange={handleAvatarFileSelect}
										disabled={isSaving}
									/>
								</>
							)}
						</div>
						<div className="col-span-2 min-w-0">
							<h1
								ref={headingRef}
								tabIndex={-1}
								className="scroll-mt-24 break-words text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-north-900"
							>
								{isEditing ? "Редактирование профиля" : user.fullName}
							</h1>
							{!isEditing && getUserHandle(user) && (
								<p className="mt-1.5 break-all text-base text-north-600 sm:text-lg">
									<span className="sr-only">Никнейм: </span>@{getUserHandle(user)}
								</p>
							)}
							{!isEditing && (
								<ProfileStats
									connectionCount={connectionCount}
									communityCount={userCommunities.length}
								/>
							)}
						</div>
						<div className="col-start-2 row-start-1 min-w-0 max-w-full justify-self-end pt-16 sm:pt-20">
							{isOwnProfile &&
								(isEditing ? (
									<div className="flex flex-wrap justify-end gap-2">
										<button
											type="submit"
											form={PROFILE_FORM_ID}
											disabled={isSaving || processingImages}
											aria-busy={isSaving}
											className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-north-100 px-4 py-2.5 text-sm font-semibold text-north-700 transition-colors hover:bg-north-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-base"
										>
											{isSaving ? (
												<Loader2 size={16} className="animate-spin motion-reduce:animate-none" />
											) : (
												<Save size={16} />
											)}{" "}
											{isSaving ? "Сохраняем…" : "Сохранить"}
										</button>
										<button
											type="button"
											onClick={handleCancel}
											disabled={isSaving}
											className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-north-100 px-4 py-2.5 text-sm font-semibold text-north-700 transition-colors hover:bg-north-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-base"
										>
											<X size={16} /> Отмена
										</button>
									</div>
								) : (
									<button
										type="button"
										onClick={() => {
											imageEditVersion.current += 1;
											setPendingImageReads(0);
											setSaveError("");
											setSaved(false);
											setIsEditing(true);
										}}
										aria-label="Редактировать профиль"
										className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-north-100 px-4 py-2.5 text-sm font-semibold text-north-700 transition-colors hover:bg-north-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-base"
									>
										<span className="sm:hidden">Изменить</span>
										<span className="hidden sm:inline">Редактировать профиль</span>
									</button>
								))}
							{!isEditing && !isOwnProfile && (
								<div className="max-w-48">
									{currentUser ? (
										<button
											type="button"
											onClick={toggleFollow}
											disabled={followPending}
											aria-busy={followPending}
											className={`inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-base ${isFollowing ? "bg-north-100 text-north-700 hover:bg-north-200" : "bg-north-800 text-white hover:bg-north-700"}`}
										>
											{followPending ? (
												<>
													<Loader2 size={16} className="animate-spin motion-reduce:animate-none" />{" "}
													Обновляем…
												</>
											) : isFollowing ? (
												<>
													<UserMinus size={16} aria-hidden="true" className="shrink-0" /> Отписаться
												</>
											) : (
												<>
													<UserPlus size={16} aria-hidden="true" className="shrink-0" /> Подписаться
												</>
											)}
										</button>
									) : (
										<p className="text-sm text-north-600">
											<Link
												to="/login"
												state={{ from: `/profile/${user.id}` }}
												className="text-north-900 font-medium underline underline-offset-2"
											>
												Войдите
											</Link>
											, чтобы подписаться на этого участника.
										</p>
									)}
								</div>
							)}
						</div>
					</div>
					{followError && (
						<p role="alert" className="mt-4 text-sm text-red-700">
							{followError}
						</p>
					)}
					{!isEditing && <MemberDetails user={user} communities={userCommunities} />}
				</div>
			</section>
			<div>
				<div className={isEditing ? "mb-8" : undefined}>
					{isEditing && (
						<ProfileEditor
							user={user}
							users={allUsers}
							saving={isSaving}
							processingImages={processingImages}
							error={saveError}
							onSave={handleSave}
							onCancel={handleCancel}
						/>
					)}
				</div>

				<div className="pt-2">
					<h2 className="font-serif text-xl font-bold text-north-900 mb-6">Публикации</h2>
					<div className="space-y-4">
						{userArticles.map((article) => (
							<FeedPost
								key={article.id}
								article={article}
								author={user}
								community={
									article.communityId
										? userCommunities.find((c) => c.id === article.communityId)
										: undefined
								}
								users={allUsers}
								currentUser={currentUser}
								onUpdated={(patch) =>
									setUserArticles((previous) =>
										previous.map((item) => (item.id === article.id ? { ...item, ...patch } : item)),
									)
								}
							/>
						))}
						{!articlesLoading && userArticles.length === 0 && (
							<p className="text-north-400 italic">Пока нет публикаций.</p>
						)}
						<InfiniteScrollSentinel
							hasMore={articlesHasMore}
							loading={articlesLoading}
							onLoadMore={loadMoreArticles}
						/>
					</div>
				</div>
			</div>
		</div>
	);
};

export default Profile;
