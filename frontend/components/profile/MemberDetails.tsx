import { Link } from "react-router-dom";
import type { Community, User } from "../../types";
import { ProfileMeta } from "./ProfileSummary";

function Bio({ text }: { text: string }) {
	return (
		<p className="whitespace-pre-wrap break-words leading-7 text-north-700">
			{text.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
				/^https?:\/\//.test(part) ? (
					<a
						// biome-ignore lint/suspicious/noArrayIndexKey: text fragments may repeat and have no stable ID
						key={index}
						href={part}
						target="_blank"
						rel="noopener noreferrer"
						className="rounded text-north-800 underline decoration-north-300 underline-offset-4 hover:decoration-north-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500"
					>
						{part}
					</a>
				) : (
					part
				),
			)}
		</p>
	);
}

export default function MemberDetails({
	user,
	communities,
}: {
	user: User;
	communities: Community[];
}) {
	const offers = [...new Set(user.clubOffers ?? [])];

	return (
		<div className="mt-5 space-y-5">
			<section aria-label="О себе" className="max-w-2xl">
				{user.bio.trim() ? (
					<Bio text={user.bio} />
				) : (
					<p className="text-sm text-north-500">Участник пока не рассказал о себе.</p>
				)}
			</section>

			<ProfileMeta user={user} />

			<section aria-labelledby="member-offers">
				<h2 id="member-offers" className="mb-2.5 text-sm font-medium text-north-600">
					Для клуба я…
				</h2>
				{offers.length > 0 && (
					<ul className="flex flex-wrap gap-2">
						{offers.map((offer) => (
							<li
								key={offer}
								className="max-w-full break-words rounded-full bg-north-100 px-3 py-1.5 text-sm text-north-700"
							>
								{offer}
							</li>
						))}
					</ul>
				)}
				{user.aboutClub?.trim() && (
					<p
						className={`${offers.length > 0 ? "mt-3 " : ""}max-w-2xl whitespace-pre-wrap break-words leading-7 text-north-700`}
					>
						{user.aboutClub}
					</p>
				)}
				{offers.length === 0 && !user.aboutClub?.trim() && (
					<p className="text-sm text-north-500">Участник пока не заполнил этот раздел.</p>
				)}
			</section>

			<section aria-labelledby="member-communities">
				<h2 id="member-communities" className="mb-2 text-sm font-medium text-north-600">
					Сообщества
				</h2>
				{communities.length > 0 ? (
					<ul className="flex flex-wrap gap-x-4 gap-y-2">
						{communities.map((community) => (
							<li key={community.id} className="min-w-0 max-w-full">
								<Link
									to={`/community/${community.id}`}
									className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg py-1 text-sm font-medium text-north-700 transition-colors hover:text-north-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-north-500 focus-visible:ring-offset-4"
								>
									<img
										src={community.coverUrl}
										alt=""
										className="h-7 w-7 shrink-0 rounded-full object-cover"
										loading="lazy"
									/>
									<span className="min-w-0 break-words">{community.name}</span>
								</Link>
							</li>
						))}
					</ul>
				) : (
					<p className="text-sm text-north-500">Пока не состоит в сообществах.</p>
				)}
			</section>
		</div>
	);
}
