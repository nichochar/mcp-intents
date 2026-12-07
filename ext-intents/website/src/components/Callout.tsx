import React from "react";
import { AlertTriangle, Info, Lightbulb, Sparkles } from "lucide-react";

export type CalloutVariant = "tip" | "note" | "warning" | "info";

interface CalloutProps {
  variant: CalloutVariant;
  title?: string;
  children: React.ReactNode;
}

const ICONS: Record<CalloutVariant, React.ReactNode> = {
  tip: <Lightbulb size={16} strokeWidth={2} />,
  note: <Info size={16} strokeWidth={2} />,
  warning: <AlertTriangle size={16} strokeWidth={2} />,
  info: <Sparkles size={16} strokeWidth={2} />,
};

export const Callout: React.FC<CalloutProps> = ({ variant, title, children }) => {
  return (
    <div className={`callout callout-${variant}`} role="note">
      <div className="callout-icon">{ICONS[variant]}</div>
      <div className="callout-body">
        {title && <div className="callout-title">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
};
