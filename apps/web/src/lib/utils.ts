import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function hashString(str: string): number {
	let hash = 0;
	for (let i = 0; i < str.length; i++) {
		const char = str.charCodeAt(i);
		hash = (hash << 5) - hash + char;
		hash = hash & hash;
	}
	return Math.abs(hash);
}

const AVATAR_COLORS = [
	"bg-basalt-tag-blue text-basalt-tag-blue-foreground",
	"bg-basalt-tag-violet text-basalt-tag-violet-foreground",
	"bg-basalt-tag-teal text-basalt-tag-teal-foreground",
	"bg-basalt-tag-amber text-basalt-tag-amber-foreground",
	"bg-basalt-tag-rose text-basalt-tag-rose-foreground",
	"bg-basalt-tag-success text-basalt-tag-success-foreground",
	"bg-basalt-tag-info text-basalt-tag-info-foreground",
	"bg-basalt-tag-warning text-basalt-tag-warning-foreground",
	"bg-basalt-tag-danger text-basalt-tag-danger-foreground",
	"bg-basalt-tag-slate text-basalt-tag-slate-foreground",
] as const;

export function getAvatarColor(name: string): string {
	const hash = hashString(name);
	return AVATAR_COLORS[hash % AVATAR_COLORS.length] as (typeof AVATAR_COLORS)[number];
}
