"use client";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import Link from "next/link";
/** Markdown sin HTML crudo. Las imágenes remotas no se cargan: podrían filtrar datos a terceros. */
export const Md = ({ children }: { children: string }) => <div className="md"><Markdown remarkPlugins={[gfm]} components={{ a: ({ href, children }) => (href?.startsWith("/") ? <Link href={href}>{children}</Link> : <a href={href} target="_blank" rel="noreferrer noopener nofollow">{children}</a>), img: ({ alt, src }) => <a href={typeof src === "string" ? src : undefined} target="_blank" rel="noreferrer noopener nofollow">{alt || "Imagen externa"}</a> }}>{children}</Markdown></div>;
