import { isNavItemActive, isRecordingsPath } from "@lyre/api/lib/sidebar-nav";
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
	Link,
	Sidebar,
	SidebarBrand,
	SidebarFooter,
	SidebarGroup,
	SidebarHeader,
	SidebarItem,
	SidebarNav,
	SidebarProvider,
	SidebarSearch,
	SidebarToggle,
	SidebarUser,
} from "@nocoo/basalt";
import { useSidebar } from "@nocoo/basalt/components/sidebar";
import { Bot, HardDrive, Key, LayoutDashboard, Mic, Settings } from "@nocoo/basalt/icons";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";

import { GlobalSearch } from "@/components/global-search";
import { useSession } from "@/hooks/use-me";
import { ACCESS_LOGOUT_URL } from "@/lib/access";
import { useLocationPathname } from "@/lib/router-compat";
import { cn, getAvatarColor } from "@/lib/utils";
import { APP_VERSION } from "@/lib/version";

import { FolderSidebar } from "./folder-sidebar";
import { useMobileNavClose } from "./mobile-nav-close";

const settingsItems = [
	{ href: "/settings", label: "General", icon: Settings, exact: true },
	{ href: "/settings/ai", label: "AI Settings", icon: Bot, exact: false },
	{ href: "/settings/tokens", label: "Device Tokens", icon: Key, exact: false },
	{ href: "/settings/storage", label: "Storage", icon: HardDrive, exact: false },
];

function AppSidebarNav() {
	const pathname = useLocationPathname();
	const navigate = useNavigate();
	const closeMobileNav = useMobileNavClose();
	const { railCollapsed } = useSidebar();
	const isRecordingsPage = isRecordingsPath(pathname);

	const go = useCallback(
		(to: string) => {
			closeMobileNav?.();
			navigate(to);
		},
		[closeMobileNav, navigate],
	);

	return (
		<>
			<SidebarGroup label="General">
				<SidebarItem
					icon={<LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
					label="Dashboard"
					active={pathname === "/"}
					onClick={() => go("/")}
				/>
			</SidebarGroup>
			<SidebarGroup label="Recordings">
				{railCollapsed ? (
					<SidebarItem
						icon={<Mic className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
						label="Recordings"
						active={isRecordingsPage}
						onClick={() => go("/recordings")}
					/>
				) : null}
				<FolderSidebar />
			</SidebarGroup>
			<SidebarGroup label="Settings">
				{settingsItems.map((item) => (
					<SidebarItem
						key={item.href}
						icon={<item.icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
						label={item.label}
						active={isNavItemActive(item, pathname)}
						onClick={() => go(item.href)}
					/>
				))}
			</SidebarGroup>
		</>
	);
}

function AppSidebarFooter() {
	const { data: session } = useSession();
	const userName = session?.user?.name ?? "User";
	const userImage = session?.user?.image;
	const userInitial = userName[0] ?? "?";

	const avatar = (
		<Avatar>
			{userImage && <AvatarImage src={userImage} alt={userName} />}
			<AvatarFallback className={cn("text-basalt-sm font-medium", getAvatarColor(userName))}>
				{userInitial}
			</AvatarFallback>
		</Avatar>
	);

	return (
		<SidebarUser
			name={userName}
			email={session?.user?.email ?? ""}
			avatar={avatar}
			signOutHref={ACCESS_LOGOUT_URL}
		/>
	);
}

function AppSidebarChrome({ dismissDrawer }: { dismissDrawer?: () => void }) {
	const closeMobileNav = useMobileNavClose();
	const [searchOpen, setSearchOpen] = useState(false);

	return (
		<Sidebar resizable={!dismissDrawer}>
			<SidebarHeader>
				<SidebarBrand
					logo={
						<Link
							href="/"
							aria-label="Home"
							className="flex items-center justify-center no-underline"
							onClick={() => closeMobileNav?.()}
						>
							<img src="/logo-80.png" alt="" width={24} height={24} />
						</Link>
					}
					name="lyre"
					version={`v${APP_VERSION}`}
					action={
						dismissDrawer ? (
							<SidebarToggle mode="dismiss" onDismiss={dismissDrawer} />
						) : (
							<SidebarToggle />
						)
					}
				/>
			</SidebarHeader>
			<SidebarNav>
				<SidebarSearch
					onClick={() => setSearchOpen((prev) => !prev)}
					shortcut="⌘K"
					registerShortcut
				>
					Search
				</SidebarSearch>
				<AppSidebarNav />
			</SidebarNav>
			<SidebarFooter>
				<AppSidebarFooter />
			</SidebarFooter>
			<GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
		</Sidebar>
	);
}

export function AppSidebar({
	collapsed,
	onCollapsedChange,
	dismissDrawer,
}: {
	collapsed: boolean;
	onCollapsedChange: (collapsed: boolean) => void;
	/** Mobile drawer: close the sheet instead of collapsing the rail. */
	dismissDrawer?: () => void;
}) {
	if (dismissDrawer) {
		return <AppSidebarChrome dismissDrawer={dismissDrawer} />;
	}

	return (
		<SidebarProvider collapsed={collapsed} onCollapsedChange={onCollapsedChange}>
			<AppSidebarChrome />
		</SidebarProvider>
	);
}
