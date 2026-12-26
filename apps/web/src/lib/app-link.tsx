import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { Link } from "react-router";

export const AppLink = forwardRef<
	HTMLAnchorElement,
	ComponentPropsWithoutRef<"a"> & { href: string }
>(function AppLink({ href, children, ...props }, ref) {
	if (/^(https?:|mailto:|tel:)/i.test(href)) {
		return (
			<a ref={ref} href={href} {...props}>
				{children}
			</a>
		);
	}
	return (
		<Link ref={ref} to={href} {...props}>
			{children}
		</Link>
	);
});
