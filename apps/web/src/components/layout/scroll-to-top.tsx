import { Fab } from "@nocoo/basalt/components/fab";
import { Rocket } from "@nocoo/basalt/icons";

export function ScrollToTop({ visible, onClick }: { visible: boolean; onClick: () => void }) {
	return (
		<Fab
			placement="absolute"
			open={!visible}
			onClick={onClick}
			aria-label="Scroll to top"
			className="right-6 bottom-6 h-10 w-10"
		>
			<Rocket className="h-4 w-4" strokeWidth={1.5} />
		</Fab>
	);
}
