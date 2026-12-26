import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@nocoo/basalt/components/table";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders markdown content with GFM support and compact prose styling.
 * Designed for AI-generated summaries and other markdown text blocks.
 */
export function Markdown({ children }: { children: string }) {
	return (
		<ReactMarkdown
			remarkPlugins={[remarkGfm]}
			components={{
				// Headings — compact sizing
				h1: ({ children: c }) => (
					<h3 className="text-base font-semibold text-basalt-foreground mt-4 mb-2 first:mt-0">
						{c}
					</h3>
				),
				h2: ({ children: c }) => (
					<h4 className="text-sm font-semibold text-basalt-foreground mt-3 mb-1 first:mt-0">{c}</h4>
				),
				h3: ({ children: c }) => (
					<h5 className="text-sm font-medium text-basalt-foreground mt-3 mb-1 first:mt-0">{c}</h5>
				),
				// Paragraphs
				p: ({ children: c }) => (
					<p className="text-sm text-basalt-foreground leading-relaxed mb-2 last:mb-0">{c}</p>
				),
				// Lists
				ul: ({ children: c }) => (
					<ul className="text-sm text-basalt-foreground list-disc pl-5 mb-2 space-y-1 last:mb-0">
						{c}
					</ul>
				),
				ol: ({ children: c }) => (
					<ol className="text-sm text-basalt-foreground list-decimal pl-5 mb-2 space-y-1 last:mb-0">
						{c}
					</ol>
				),
				li: ({ children: c }) => <li className="leading-relaxed">{c}</li>,
				// Inline
				strong: ({ children: c }) => <strong className="font-semibold">{c}</strong>,
				em: ({ children: c }) => <em className="italic">{c}</em>,
				code: ({ children: c }) => (
					<code className="rounded-basalt-xs bg-basalt-muted px-1 text-xs font-mono">{c}</code>
				),
				// Block code
				pre: ({ children: c }) => (
					<pre className="rounded-basalt-md bg-basalt-muted p-3 text-xs font-mono overflow-x-auto mb-2 last:mb-0">
						{c}
					</pre>
				),
				// Blockquote
				blockquote: ({ children: c }) => (
					<blockquote className="border-l-2 border-basalt-border pl-3 text-sm text-basalt-muted-foreground italic mb-2 last:mb-0">
						{c}
					</blockquote>
				),
				// Horizontal rule
				hr: () => <hr className="border-basalt-border my-3" />,
				// Table (GFM)
				table: ({ children: c }) => (
					<div className="overflow-x-auto mb-2 last:mb-0">
						<Table density="compact">{c}</Table>
					</div>
				),
				thead: ({ children: c }) => <TableHeader>{c}</TableHeader>,
				tbody: ({ children: c }) => <TableBody>{c}</TableBody>,
				tr: ({ children: c }) => <TableRow>{c}</TableRow>,
				th: ({ children: c }) => <TableHead>{c}</TableHead>,
				td: ({ children: c }) => <TableCell>{c}</TableCell>,
				// Links
				a: ({ children: c, href }) => (
					<a
						href={href}
						className="text-basalt-link underline underline-offset-2 hover:text-basalt-link/80"
						target="_blank"
						rel="noopener noreferrer"
					>
						{c}
					</a>
				),
			}}
		>
			{children}
		</ReactMarkdown>
	);
}
