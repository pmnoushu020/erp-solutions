"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * Strips formatting commas and returns a clean numeric string ("2500.50")
 * suitable for parent state and Number(...) arithmetic.
 */
export function stripNumberCommas(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  return String(val).replace(/,/g, "").trim();
}

/**
 * Formats a numeric value with US-style comma separators and fixed decimals,
 * e.g. "2500" -> "2,500.00".
 */
export function formatNumberWithCommas(
  val: string | number | null | undefined,
  decimals = 2
): string {
  const raw = stripNumberCommas(val);
  if (!raw || raw === "-" || raw === ".") return "";
  const num = Number(raw);
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatLiveGroupedString(
  cleanRaw: string,
  allowNegative: boolean
): string {
  if (!cleanRaw) return "";
  const isNeg = allowNegative && cleanRaw.startsWith("-");
  const unsigned = cleanRaw.replace(/-/g, "");
  const hasDot = unsigned.includes(".");
  const [intPart = "", decPart = ""] = unsigned.split(".");
  const normalizedInt =
    intPart === ""
      ? ""
      : Number(intPart).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const sign = isNeg ? "-" : "";
  if (hasDot) {
    return `${sign}${normalizedInt || "0"}.${decPart}`;
  }
  return `${sign}${normalizedInt}`;
}

export interface AmountInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange"
  > {
  value: string | number;
  decimals?: number;
  allowNegative?: boolean;
  onValueChange?: (rawNumeric: string) => void;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Text-based numeric input with:
 * - Zero browser up/down spin buttons
 * - Automatic comma grouping as you type (e.g. 2,500)
 * - Automatic fixed 2-digit decimals on blur & display (e.g. 2,500.00)
 * - Clean unformatted numeric strings emitted to parent React state
 */
export function AmountInput({
  value,
  decimals = 2,
  allowNegative = false,
  onValueChange,
  onChange,
  onFocus,
  onBlur,
  className = "",
  ...rest
}: AmountInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [liveText, setLiveText] = useState(() =>
    formatNumberWithCommas(value, decimals)
  );
  const pendingCaretDigitsRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isFocused) {
      setLiveText(formatNumberWithCommas(value, decimals));
    }
  }, [value, decimals, isFocused]);

  useEffect(() => {
    if (
      isFocused &&
      pendingCaretDigitsRef.current !== null &&
      inputRef.current
    ) {
      const targetChars = pendingCaretDigitsRef.current;
      pendingCaretDigitsRef.current = null;
      const str = liveText;
      let seen = 0;
      let pos = str.length;
      for (let i = 0; i < str.length; i++) {
        if (str[i] !== ",") {
          seen += 1;
        }
        if (seen >= targetChars) {
          pos = i + 1;
          break;
        }
      }
      if (targetChars === 0) pos = 0;
      try {
        inputRef.current.setSelectionRange(pos, pos);
      } catch {
        // ignore selection errors
      }
    }
  }, [liveText, isFocused]);

  const emitChange = useCallback(
    (rawNumeric: string, originalEvent: React.ChangeEvent<HTMLInputElement>) => {
      onValueChange?.(rawNumeric);
      if (onChange) {
        const syntheticEvent = {
          ...originalEvent,
          target: {
            ...originalEvent.target,
            value: rawNumeric,
          },
          currentTarget: {
            ...originalEvent.currentTarget,
            value: rawNumeric,
          },
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(syntheticEvent);
      }
    },
    [onChange, onValueChange]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawInput = e.target.value;
    const caret = e.target.selectionStart ?? rawInput.length;
    const beforeCaret = rawInput.slice(0, caret);
    const nonCommaBeforeCaret = beforeCaret.replace(/[^0-9.-]/g, "").length;

    // Sanitize: allow optional leading '-' (when allowNegative), digits, single '.'
    let cleaned = rawInput.replace(/,/g, "");
    if (allowNegative) {
      const hasMinus = cleaned.startsWith("-");
      cleaned = cleaned.replace(/-/g, "");
      if (hasMinus) cleaned = `-${cleaned}`;
    } else {
      cleaned = cleaned.replace(/-/g, "");
    }
    cleaned = cleaned.replace(/[^0-9.-]/g, "");

    const firstDot = cleaned.indexOf(".");
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) +
        cleaned.slice(firstDot + 1).replace(/\./g, "");
    }

    if (decimals === 0 && firstDot !== -1) {
      cleaned = cleaned.slice(0, firstDot);
    }

    pendingCaretDigitsRef.current = nonCommaBeforeCaret;
    const formatted = formatLiveGroupedString(cleaned, allowNegative);
    setLiveText(formatted);
    emitChange(cleaned, e);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    const currentFormatted = formatNumberWithCommas(value, decimals);
    setLiveText(currentFormatted);
    requestAnimationFrame(() => {
      try {
        e.target.select();
      } catch {
        // ignore
      }
    });
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    const clean = stripNumberCommas(liveText);
    if (!clean || clean === "-" || clean === ".") {
      setLiveText("");
      if (String(value) !== "") {
        onValueChange?.("");
        if (onChange) {
          const synthetic = {
            ...e,
            target: { ...e.target, value: "" },
            currentTarget: { ...e.currentTarget, value: "" },
          } as unknown as React.ChangeEvent<HTMLInputElement>;
          onChange(synthetic);
        }
      }
      onBlur?.(e);
      return;
    }

    const num = Number(clean);
    if (!Number.isFinite(num)) {
      setLiveText(formatNumberWithCommas(value, decimals));
      onBlur?.(e);
      return;
    }

    const fixedRaw = num.toFixed(decimals);
    setLiveText(formatNumberWithCommas(fixedRaw, decimals));
    if (stripNumberCommas(value) !== fixedRaw) {
      onValueChange?.(fixedRaw);
      if (onChange) {
        const synthetic = {
          ...e,
          target: { ...e.target, value: fixedRaw },
          currentTarget: { ...e.currentTarget, value: fixedRaw },
        } as unknown as React.ChangeEvent<HTMLInputElement>;
        onChange(synthetic);
      }
    }
    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode={decimals === 0 ? "numeric" : "decimal"}
      value={liveText}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={className}
    />
  );
}
