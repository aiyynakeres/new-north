import { useCallback, useEffect, useState } from "react";
import FeedPost from "../components/feed/FeedPost";
import FeedSidebar from "../components/feed/FeedSidebar";
import InfiniteScrollSentinel from "../components/ui/InfiniteScrollSentinel";
import { useInfiniteArticles } from "../hooks/useInfiniteArticles";
import { api } from "../services/api";
import type { Community, User } from "../types";
import "./Home.css";

export default function Feed({ currentUser }: { currentUser: User | null }) {
	const [users, setUsers] = useState<User[]>([]);
	const [communities, setCommunities] = useState<Community[]>([]);
	const [metadataError, setMetadataError] = useState(false);
	const [metadataLoading, setMetadataLoading] = useState(true);
	const [feedErrors, setFeedErrors] = useState<Record<string, boolean>>({});
	const feedKey = `feed:${currentUser?.id ?? ""}`;
	const feedError = feedErrors[feedKey] ?? false;

	const fetchArticles = useCallback(
		async (limit: number, offset: number) => {
			setFeedErrors((errors) => ({ ...errors, [feedKey]: false }));
			try {
				return await api.getFeed(limit, offset);
			} catch (error) {
				setFeedErrors((errors) => ({ ...errors, [feedKey]: true }));
				throw error;
			}
		},
		[feedKey],
	);
	const { articles, hasMore, loading, loadMore, reload, setArticles } = useInfiniteArticles(
		feedKey,
		fetchArticles,
	);

	const loadMetadata = useCallback(async () => {
		setMetadataError(false);
		setMetadataLoading(true);
		try {
			const [allUsers, allCommunities] = await Promise.all([api.getUsers(), api.getCommunities()]);
			setUsers(allUsers);
			setCommunities(allCommunities);
		} catch {
			setMetadataError(true);
		} finally {
			setMetadataLoading(false);
		}
	}, []);
	useEffect(() => {
		void loadMetadata();
	}, [loadMetadata]);

	return (
		<div className="nn-home">
			<div className="home-grid">
				<main className="home-feed">
					<h1>Главная</h1>
					<div aria-busy={loading}>
						{metadataError && (
							<div role="alert" className="home-notice">
								Не удалось загрузить авторов и сообщества.{" "}
								<button type="button" onClick={() => void loadMetadata()}>
									Повторить
								</button>
							</div>
						)}
						<div className="home-feed__posts">
							{articles.map((article) => (
								<FeedPost
									key={article.id}
									article={article}
									author={users.find((user) => user.id === article.authorId)}
									community={communities.find((community) => community.id === article.communityId)}
									users={users}
									currentUser={currentUser}
									onUpdated={(patch) =>
										setArticles((previous) =>
											previous.map((item) =>
												item.id === article.id ? { ...item, ...patch } : item,
											),
										)
									}
								/>
							))}
						</div>
						{feedError && (
							<div role="alert" className="home-notice">
								Не удалось загрузить публикации.{" "}
								<button type="button" onClick={() => void reload()}>
									Повторить
								</button>
							</div>
						)}
						{!loading && !feedError && !metadataError && articles.length === 0 && (
							<p className="home-empty" role="status">
								Пока нет публикаций.
							</p>
						)}
						{!feedError && (
							<InfiniteScrollSentinel hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
						)}
					</div>
				</main>
				<FeedSidebar
					communities={communities}
					users={users}
					loading={metadataLoading}
					loadError={metadataError}
				/>
			</div>
		</div>
	);
}
