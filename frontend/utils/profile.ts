import type { User } from "../types";

export function getUserHandle(user: Pick<User, "nickname" | "telegramHandle">): string {
	return (user.nickname?.trim() || user.telegramHandle.trim()).replace(/^@/, "");
}

export function sortUsersByJoinedAt(users: readonly User[]): User[] {
	return [...users].sort((a, b) => (Date.parse(b.joinedAt) || 0) - (Date.parse(a.joinedAt) || 0));
}

export const CLUB_OFFER_OPTIONS = [
	"Открыт к общению",
	"Готов выпить кофе",
	"Могу показать офис",
	"Готов помочь советом",
	"Хочу дружить",
	"Ищу работу",
];
