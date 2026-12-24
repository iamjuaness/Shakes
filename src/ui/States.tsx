import type { ReactNode } from "react";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

// There is nothing here yet: what this place is for, and the action that fills it.
export const Empty = ({ icon, title, text, children }: { icon?: IconName; title?: string; text: string; children?: ReactNode }) => (
  <div className="empty">{icon && <Icon name={icon} />}{title && <strong>{title}</strong>}<p>{text}</p>{children}</div>
);

// Work in progress. It has no percentage: the parts that load do not report one.
export const Loading = ({ text }: { text: string }) => <div className="empty loading" role="status"><progress aria-hidden="true" /><p>{text}</p></div>;
