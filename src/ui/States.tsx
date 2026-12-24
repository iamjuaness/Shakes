import type { ReactNode } from "react";
import { t } from "../i18n";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";

// The three states of a panel without content (INT-04). All the panels and the tools use them.

// There is nothing here yet: what this place is for, and the action that fills it.
export const Empty = ({ icon, title, text, children }: { icon?: IconName; title?: string; text: string; children?: ReactNode }) => (
  <div className="empty">{icon && <Icon name={icon} />}{title && <strong>{title}</strong>}<p>{text}</p>{children}</div>
);

// The page itself loads. It has no percentage: the parts that load do not report one.
export const Loading = ({ text }: { text: string }) => <div className="empty loading" role="status"><progress aria-hidden="true" /><p>{text}</p></div>;
// Work that reports how much is done, above what is ready. The text says the numbers, because a reader does not read the bar.
export const Progress = ({ text, value, max }: { text: string; value: number; max: number }) => (
  <div className="work" role="status"><progress value={value} max={Math.max(1, max)} aria-hidden="true" /><span className="muted">{text}</span></div>
);

// Something failed: what stopped, and the action that tries again. `children`: another way out.
export const Failure = ({ title, text, onRetry, children }: { title?: string; text: string; onRetry: () => void; children?: ReactNode }) => (
  <div className="empty failure" role="alert"><Icon name="warning" />{title && <strong>{title}</strong>}<p>{text}</p><div className="row"><button type="button" onClick={onRetry}>{t("err.reintentar")}</button>{children}</div></div>
);
