"use client";

import React, { useEffect, useState } from "react";
import { formatAmount, formatCurrency, formatDate } from "@/lib/utils";
import type { Payment } from "@/types/database";

export type PrintDensityMode = "short" | "medium" | "long";

export interface PrintVisibility {
  showServices: boolean;
  showSpareParts: boolean;
  showDiscount: boolean;
  showVat: boolean;
}

export interface PrintInfoField {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
  uppercase?: boolean;
  small?: boolean;
  fullWidth?: boolean;
}

export const TERMS_AND_CONDITIONS: string[] = [
  "We are not responsible if warranties over on spare parts, vehicles Or Mechanical And Electrician Work.",
  "We are not liable for any scratches, dents, or prior accidental damage.",
  "Any additional work requested or required will be charged separately.",
  "Please remove all personal items; we are not responsible for any loss or damage to items left in the car.",
  "This quotation is only valid for the specific issues listed above.",
  "The customer is responsible for providing all necessary repair parts.",
  "If hidden issues are found during inspection, we will contact you for approval before starting extra work.",
  "Kindly note that spare parts purchased-original or otherwise-are non-refundable and can only be exchanged.",
  "The customer should first ensure that any spare part they purchase matches the vehicle’s specifications.",
];

export function getPrintDensityMode(totalItemCount: number): PrintDensityMode {
  if (totalItemCount >= 11) return "long";
  if (totalItemCount >= 5) return "medium";
  return "short";
}

export function resolvePrintVisibility(params: {
  servicesCount: number;
  sparePartsCount: number;
  discount: number;
  vatAmount: number;
}): PrintVisibility {
  const discountVal = Number(params.discount);
  const vatVal = Number(params.vatAmount);
  return {
    showServices: params.servicesCount > 0,
    showSpareParts: params.sparePartsCount > 0,
    showDiscount: Number.isFinite(discountVal) && discountVal > 0.004,
    showVat: Number.isFinite(vatVal) && vatVal > 0.004,
  };
}

export function cleanOptionalText(val: unknown): string {
  if (val === null || val === undefined) return "";
  const s = String(val).trim();
  if (!s || s === "—" || s === "-" || s.toLowerCase() === "n/a") return "";
  return s;
}

export function getDensityClasses(mode: PrintDensityMode) {
  switch (mode) {
    case "short":
      return {
        rootText: "text-[10px]",
        sectionGap: "mb-3",
        headerPad: "p-3",
        tableHeaderText: "text-[8.5px]",
        tableRowText: "text-[9.5px]",
        tableCellPad: "py-2 px-2.5",
        infoCellPad: "py-1 px-2.5",
        infoText: "text-[9px]",
        termsText: "text-[7.5px] leading-[1.35]",
        termsHeading: "text-[8.5px]",
        termsPad: "p-2.5",
        summaryText: "text-[9.5px]",
        summaryCellPad: "py-1.5 px-3",
        totalText: "text-[11.5px]",
        totalPad: "py-2 px-3",
        sigMinHeight: "68px",
        sigTopPad: "pt-2.5",
      };
    case "medium":
      return {
        rootText: "text-[9px]",
        sectionGap: "mb-2",
        headerPad: "p-2.5",
        tableHeaderText: "text-[8px]",
        tableRowText: "text-[8.75px]",
        tableCellPad: "py-1.25 px-2",
        infoCellPad: "py-0.75 px-2",
        infoText: "text-[8.25px]",
        termsText: "text-[6.75px] leading-[1.25]",
        termsHeading: "text-[7.75px]",
        termsPad: "p-2",
        summaryText: "text-[8.75px]",
        summaryCellPad: "py-1 px-2.5",
        totalText: "text-[10.5px]",
        totalPad: "py-1.5 px-2.5",
        sigMinHeight: "66px",
        sigTopPad: "pt-3",
      };
    case "long":
      // Keep font sizes readable across multiple A4 pages — never compress to tiny text!
      return {
        rootText: "text-[9px]",
        sectionGap: "mb-2.5",
        headerPad: "p-2.5",
        tableHeaderText: "text-[8px]",
        tableRowText: "text-[8.75px]",
        tableCellPad: "py-1.5 px-2",
        infoCellPad: "py-0.75 px-2",
        infoText: "text-[8.25px]",
        termsText: "text-[7px] leading-[1.28]",
        termsHeading: "text-[8px]",
        termsPad: "p-2",
        summaryText: "text-[9px]",
        summaryCellPad: "py-1.25 px-2.5",
        totalText: "text-[10.75px]",
        totalPad: "py-1.5 px-2.5",
        sigMinHeight: "70px",
        sigTopPad: "pt-3",
      };
  }
}

/**
 * Gap-free two-column Customer/Document & Vehicle Information grid.
 * Each side renders only fields that actually contain data so hiding optional
 * fields never leaves blank rows or awkward empty spaces.
 */
export function PrintInfoGrid({
  leftFields,
  rightFields,
  fullWidthFields = [],
  density,
  sectionGap,
}: {
  leftFields: PrintInfoField[];
  rightFields: PrintInfoField[];
  fullWidthFields?: PrintInfoField[];
  density: ReturnType<typeof getDensityClasses>;
  sectionGap: string;
}) {
  const hasRight = rightFields.length > 0;
  const hasLeft = leftFields.length > 0;

  if (!hasLeft && !hasRight && fullWidthFields.length === 0) return null;

  // If no vehicle fields exist (e.g. Counter Sale), flow leftFields neatly into 2 columns
  const effectiveLeft = hasRight ? leftFields : leftFields.filter((_, i) => i % 2 === 0);
  const effectiveRight = hasRight ? rightFields : leftFields.filter((_, i) => i % 2 === 1);

  const renderColumnTable = (fields: PrintInfoField[], hasRightBorder: boolean) => (
    <div className={hasRightBorder ? "border-r border-black" : ""}>
      <table
        className="w-full table-fixed border-collapse text-left"
        style={{ width: "100%", tableLayout: "fixed" }}
      >
        <colgroup>
          <col style={{ width: "31%" }} />
          <col style={{ width: "69%" }} />
        </colgroup>
        <tbody>
          {fields.map((field, idx) => {
            const isLast = idx === fields.length - 1;
            return (
              <tr
                key={`${field.label}-${idx}`}
                className={isLast ? "" : "border-b border-gray-300"}
                data-pdf-avoid="true"
              >
                <td
                  className={`bg-gray-100 font-bold text-gray-800 border-r border-gray-300 align-top ${density.infoCellPad} ${density.infoText}`}
                >
                  {field.label}:
                </td>
                <td
                  className={`text-black align-top break-words ${density.infoCellPad} ${density.infoText} ${
                    field.bold ? "font-bold" : ""
                  } ${field.mono ? "font-mono" : ""} ${field.uppercase ? "uppercase" : ""} ${
                    field.small ? "text-[8px]" : ""
                  }`}
                >
                  {field.value}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      className={`border border-black ${sectionGap} w-full overflow-hidden bg-white print-keep-together`}
      data-pdf-avoid="true"
    >
      <div className={effectiveRight.length > 0 ? "grid grid-cols-2 items-stretch" : "w-full"}>
        {effectiveLeft.length > 0 &&
          renderColumnTable(effectiveLeft, effectiveRight.length > 0)}
        {effectiveRight.length > 0 && renderColumnTable(effectiveRight, false)}
      </div>

      {fullWidthFields.length > 0 && (
        <table
          className="w-full table-fixed border-collapse text-left border-t border-gray-300"
          style={{ width: "100%", tableLayout: "fixed" }}
        >
          <colgroup>
            <col style={{ width: "15.5%" }} />
            <col style={{ width: "84.5%" }} />
          </colgroup>
          <tbody>
            {fullWidthFields.map((field, idx) => (
              <tr
                key={`full-${field.label}-${idx}`}
                className={idx === fullWidthFields.length - 1 ? "" : "border-b border-gray-300"}
                data-pdf-avoid="true"
              >
                <td
                  className={`bg-gray-100 font-bold text-gray-800 border-r border-gray-300 align-top ${density.infoCellPad} ${density.infoText}`}
                >
                  {field.label}:
                </td>
                <td
                  className={`text-black align-top break-words ${density.infoCellPad} ${density.infoText} ${
                    field.bold ? "font-bold" : ""
                  } ${field.mono ? "font-mono" : ""}`}
                >
                  {field.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/**
 * Shared Terms & Conditions section (preserving exact company wording in red).
 */
export function PrintTermsBlock({
  density,
  sectionGap,
}: {
  density: ReturnType<typeof getDensityClasses>;
  sectionGap: string;
}) {
  return (
    <div
      className={`border border-black ${density.termsPad} ${sectionGap} bg-white ${density.termsText} print-keep-together`}
      data-pdf-avoid="true"
    >
      <p
        className={`font-black uppercase mb-1 ${density.termsHeading} tracking-wider print-red`}
        style={{ color: "#dc2626" }}
      >
        TERMS &amp; CONDITIONS:
      </p>
      <ol
        className="list-decimal pl-4 space-y-0.5 font-medium print-red"
        style={{ color: "#dc2626" }}
      >
        {TERMS_AND_CONDITIONS.map((item, idx) => (
          <li key={idx} style={{ color: "#dc2626" }}>
            {item}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Shared Billing Summary & Payment Status block with strictly conditional rows:
 * - Hides Services Subtotal if no services exist
 * - Hides Spare Parts Subtotal if no spare parts exist
 * - Hides Discount row if discount is 0 / empty / null
 * - Hides VAT row if VAT amount is 0 / not applied
 */
export function PrintBillingSummary({
  servicesTotal,
  sparePartsTotal,
  subtotal,
  discount,
  discountLabel,
  vatLabel,
  vatAmount,
  total,
  paid,
  balance,
  visibility,
  paymentStatusText,
  paymentColorHex,
  paymentBgHex,
  paymentMethod,
  payments = [],
  density,
  sectionGap,
}: {
  servicesTotal: number;
  sparePartsTotal: number;
  subtotal: number;
  discount: number;
  discountLabel: string;
  vatLabel: string;
  vatAmount: number;
  total: number;
  paid: number;
  balance: number;
  visibility: PrintVisibility;
  paymentStatusText: string;
  paymentColorHex: string;
  paymentBgHex?: string;
  paymentMethod?: string | null;
  payments?: Payment[];
  density: ReturnType<typeof getDensityClasses>;
  sectionGap: string;
}) {
  const cleanMethod = cleanOptionalText(paymentMethod);

  return (
    <div
      className={`border border-black ${sectionGap} bg-white overflow-hidden print-keep-together`}
      data-pdf-avoid="true"
    >
      <div className="grid grid-cols-12 items-stretch">
        {/* Left: Payment Status & Optional Payment Transactions */}
        <div className="col-span-6 p-3 border-r border-black flex flex-col justify-start bg-gray-50/50">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[8.5px] uppercase font-black text-gray-800 tracking-wide">
              Payment Status:
            </span>
            <span
              className="px-2.5 py-0.5 rounded font-black text-[9.5px] uppercase border tracking-wider"
              style={{
                color: paymentColorHex,
                borderColor: paymentColorHex,
                backgroundColor: paymentBgHex || "#ffffff",
              }}
            >
              {paymentStatusText.replace(/_/g, " ")}
            </span>
          </div>

          {cleanMethod && (
            <div className="text-[8.5px] text-gray-700 mt-1.5 font-semibold">
              Method:{" "}
              <span className="uppercase font-mono text-black">
                {cleanMethod.replace(/_/g, " ")}
              </span>
            </div>
          )}

          {payments.length > 0 && (
            <div className="mt-2 pt-2 border-t border-gray-300">
              <span className="text-[7.5px] uppercase font-bold text-gray-700 block mb-1 tracking-wide">
                Payment Transactions:
              </span>
              <table className="w-full text-[8px] border-collapse">
                <tbody>
                  {payments.map((pm, pIdx) => (
                    <tr
                      key={pm.id || pIdx}
                      className={pIdx === payments.length - 1 ? "" : "border-b border-gray-200"}
                    >
                      <td className="py-0.5 font-mono text-gray-600">
                        {formatDate(pm.payment_date || pm.created_at)}
                      </td>
                      <td className="py-0.5 font-bold uppercase text-gray-800 px-1">
                        {pm.payment_method}
                      </td>
                      <td className="py-0.5 text-right font-mono font-bold text-emerald-700">
                        {formatCurrency(pm.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Strictly Conditional Billing Rows */}
        <div className="col-span-6">
          <table className={`w-full text-right border-collapse ${density.summaryText}`}>
            <tbody>
              {visibility.showServices && (
                <tr className="border-b border-gray-200">
                  <td className={`${density.summaryCellPad} text-gray-700 font-semibold`}>
                    Services Subtotal:
                  </td>
                  <td className={`${density.summaryCellPad} font-mono font-semibold text-black whitespace-nowrap`}>
                    {formatCurrency(servicesTotal)}
                  </td>
                </tr>
              )}

              {visibility.showSpareParts && (
                <tr className="border-b border-gray-200">
                  <td className={`${density.summaryCellPad} text-gray-700 font-semibold`}>
                    Spare Parts Subtotal:
                  </td>
                  <td className={`${density.summaryCellPad} font-mono font-semibold text-black whitespace-nowrap`}>
                    {formatCurrency(sparePartsTotal)}
                  </td>
                </tr>
              )}

              <tr className="border-b border-gray-300 bg-gray-50">
                <td className={`${density.summaryCellPad} text-gray-900 font-bold`}>
                  Subtotal:
                </td>
                <td className={`${density.summaryCellPad} font-mono font-bold text-black whitespace-nowrap`}>
                  AED {formatAmount(subtotal)}
                </td>
              </tr>

              {visibility.showDiscount && (
                <tr className="border-b border-gray-200 bg-emerald-50/50">
                  <td className={`${density.summaryCellPad} font-semibold text-emerald-700`}>
                    {discountLabel}
                  </td>
                  <td className={`${density.summaryCellPad} font-mono font-bold text-emerald-700 whitespace-nowrap`}>
                    -AED {formatAmount(discount)}
                  </td>
                </tr>
              )}

              {visibility.showVat && (
                <tr className="border-b border-gray-200">
                  <td className={`${density.summaryCellPad} text-gray-700 font-semibold`}>
                    {vatLabel}
                  </td>
                  <td className={`${density.summaryCellPad} font-mono font-semibold text-black whitespace-nowrap`}>
                    AED {formatAmount(vatAmount)}
                  </td>
                </tr>
              )}

              <tr
                className={`border-t-2 border-b border-black bg-gray-100 ${density.totalText}`}
                style={{
                  backgroundColor: "#f3f4f6",
                  borderTop: "2px solid #000000",
                }}
              >
                <td className={`${density.totalPad} font-black text-black uppercase tracking-wider`}>
                  Total Amount:
                </td>
                <td className={`${density.totalPad} font-mono font-black text-black whitespace-nowrap`}>
                  AED {formatAmount(total)}
                </td>
              </tr>

              <tr className="border-b border-gray-200 bg-emerald-50/35">
                <td
                  className={`${density.summaryCellPad} font-bold ${
                    paid > 0 ? "text-emerald-700" : "text-gray-600"
                  }`}
                >
                  Paid Amount:
                </td>
                <td
                  className={`${density.summaryCellPad} font-mono font-bold whitespace-nowrap ${
                    paid > 0 ? "text-emerald-700" : "text-gray-800"
                  }`}
                >
                  AED {formatAmount(paid)}
                </td>
              </tr>

              <tr className={balance > 0 ? "bg-rose-50/45" : "bg-emerald-50/35"}>
                <td
                  className={`${density.summaryCellPad} font-black ${
                    balance > 0 ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  Pending Balance:
                </td>
                <td
                  className={`${density.summaryCellPad} font-mono font-black whitespace-nowrap ${
                    balance > 0 ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  AED {formatAmount(balance)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * Shared bottom Signature Block for both Invoices and Job Cards.
 */
export function PrintSignatureBlock({
  variant,
  density,
  showStampAndSignature = false,
}: {
  variant: "invoice" | "job_card";
  density: ReturnType<typeof getDensityClasses>;
  showStampAndSignature?: boolean;
}) {
  const containerClass = variant === "invoice" ? "invoice-signatures" : "job-card-signatures";
  const gridClass = variant === "invoice" ? "invoice-signatures-grid" : "signatures-grid";
  const boxClass = variant === "invoice" ? "invoice-sig-box" : "signature-box";

  return (
    <div
      className={`${containerClass} w-full mt-2 pt-2 text-black print-keep-together`}
      data-pdf-avoid="true"
    >
      <div className={`${gridClass} grid grid-cols-2 gap-8 w-full`}>
        {/* LEFT: Company Authorized Signature */}
        <div
          className={`${boxClass} text-left flex flex-col justify-between`}
          style={{ minHeight: density.sigMinHeight }}
        >
          <div>
            <p className="font-bold text-[9px] text-black uppercase tracking-wider">
              ATIQ JEHAN AUTO REPAIR
            </p>
            {showStampAndSignature && (
              <div className="flex items-center gap-3 my-1">
                <div className="flex-shrink-0">
                  <img
                    src="/print/company-stamp.png"
                    alt="Company Stamp"
                    className="company-stamp"
                    style={{ width: "65px", height: "auto", objectFit: "contain" }}
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <img
                    src="/print/company-signature.png"
                    alt="Company Signature"
                    className="company-signature"
                    style={{ width: "100px", height: "auto", objectFit: "contain" }}
                  />
                </div>
              </div>
            )}
            <p className="text-[8px] text-gray-700 font-medium mt-0.5">
              Authorized Signature
            </p>
          </div>
          <div className={`mt-auto ${density.sigTopPad}`}>
            <div
              className="border-b border-black w-full"
              style={{ borderBottom: "1px solid #000000" }}
            />
          </div>
        </div>

        {/* RIGHT: Customer Signature */}
        <div
          className={`${boxClass} text-left flex flex-col justify-between`}
          style={{ minHeight: density.sigMinHeight }}
        >
          <div>
            <p className="font-bold text-[9px] text-black uppercase tracking-wider">
              CUSTOMER
            </p>
            <p className="text-[8px] text-gray-700 font-medium mt-0.5">
              Customer Signature
            </p>
          </div>
          <div className={`mt-auto ${density.sigTopPad}`}>
            <div
              className="border-b border-black w-full"
              style={{ borderBottom: "1px solid #000000" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Dynamically estimates how many empty bordered rows fit cleanly between the last
 * real item row and the Terms & Conditions section on a single printable A4 page.
 *
 * Uses the actual section counts (info fields, real items, billing summary rows,
 * payment transactions, stamp/signatures, density padding, and margins) instead
 * of a fixed row count. Returns 0 for multi-page (long) documents.
 */
export function estimateFillerRowCount(params: {
  layoutMode: PrintDensityMode;
  leftInfoCount: number;
  rightInfoCount: number;
  fullWidthInfoCount: number;
  serviceCount: number;
  partCount: number;
  showDiscount: boolean;
  showVat: boolean;
  paymentCount: number;
  hasStampAndSignature: boolean;
  hasPaymentMethod?: boolean;
}): number {
  if (params.layoutMode === "long") return 0;

  // Target printable A4 height in CSS px (96 DPI):
  // Short/medium uses 1090px container minus ~40px vertical padding = 1050px usable.
  const usableHeightPx = params.layoutMode === "short" ? 1050 : 1044;
  const gapPx = params.layoutMode === "short" ? 12 : 8;

  // Measure estimated heights per actual rendered block
  const headerH = params.layoutMode === "short" ? 104 : 96;

  const infoRowH = params.layoutMode === "short" ? 21 : 18;
  const effectiveInfoRows =
    params.rightInfoCount > 0
      ? Math.max(params.leftInfoCount, params.rightInfoCount)
      : Math.ceil(params.leftInfoCount / 2);
  const infoGridH =
    effectiveInfoRows * infoRowH + params.fullWidthInfoCount * infoRowH + 4;

  const sectionBarH = 26;
  const tableHeadH = 25;
  const itemRowH = params.layoutMode === "short" ? 29.5 : 23;

  const hasServices = params.serviceCount > 0;
  const hasParts = params.partCount > 0;

  let tablesH = 0;
  if (hasServices) {
    tablesH += sectionBarH + tableHeadH + params.serviceCount * itemRowH + 2;
  }
  if (hasParts) {
    tablesH += sectionBarH + tableHeadH + params.partCount * itemRowH + 2;
  }
  if (hasServices && hasParts) {
    tablesH += gapPx;
  }

  const termsH = params.layoutMode === "short" ? 132 : 114;

  const summaryRowH = params.layoutMode === "short" ? 26 : 21;
  const summaryTotalH = params.layoutMode === "short" ? 32 : 26;
  const summaryRowsCount =
    (hasServices ? 1 : 0) +
    (hasParts ? 1 : 0) +
    1 + // Subtotal
    (params.showDiscount ? 1 : 0) +
    (params.showVat ? 1 : 0) +
    2; // Paid Amount + Pending Balance
  const leftSummaryMinH =
    46 +
    (params.hasPaymentMethod ? 20 : 0) +
    (params.paymentCount > 0 ? 22 + params.paymentCount * 16 : 0);
  const billingH = Math.max(
    summaryRowsCount * summaryRowH + summaryTotalH + 4,
    leftSummaryMinH
  );

  const signaturesH = params.hasStampAndSignature
    ? params.layoutMode === "short"
      ? 118
      : 108
    : params.layoutMode === "short"
    ? 82
    : 72;

  // Total gaps: header->info, info->table(s), lastTable->terms, terms->billing, billing->signatures
  const totalGaps = gapPx * 5;
  const usedHeightPx = headerH + infoGridH + tablesH + termsH + billingH + signaturesH + totalGaps;
  const remainingPx = usableHeightPx - usedHeightPx;

  if (remainingPx < itemRowH) return 0;
  return Math.max(0, Math.min(28, Math.floor(remainingPx / itemRowH)));
}

/**
 * Client-side refinement hook: measures the actual rendered A4 container height
 * and exact row height after mount so the filler grid meets Terms & Conditions
 * cleanly without overflowing onto an extra page.
 */
export function useDynamicFillerRowCount(
  rootRef: React.RefObject<HTMLDivElement | null>,
  fillerTableRef: React.RefObject<HTMLTableElement | null>,
  estimatedCount: number,
  enabled: boolean,
  depsKey: string
): number {
  const [count, setCount] = useState(estimatedCount);

  useEffect(() => {
    setCount(estimatedCount);
  }, [estimatedCount, depsKey]);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const root = rootRef.current;
      const table = fillerTableRef.current;
      if (!root || !table) return;

      const sampleRow = table.querySelector<HTMLTableRowElement>("tbody tr");
      const rowHeight = sampleRow?.getBoundingClientRect().height || 0;
      if (rowHeight < 12) return;

      // Actual free height inside the table wrapper not yet filled by real/blank rows
      const wrapper = table.parentElement;
      if (!wrapper) return;

      const wrapperHeight = wrapper.getBoundingClientRect().height;
      const headerEl = wrapper.querySelector<HTMLElement>(".print-section-bar");
      const headerHeight = headerEl?.getBoundingClientRect().height || 0;
      const tableHeight = table.getBoundingClientRect().height;

      const leftoverPx = wrapperHeight - (headerHeight + tableHeight);
      if (leftoverPx >= rowHeight) {
        const extra = Math.floor(leftoverPx / rowHeight);
        setCount((prev) => Math.min(30, prev + extra));
      } else if (leftoverPx < -rowHeight * 0.5 && count > 0) {
        // Trim only if we accidentally overshot the single-page height
        const rootOverflow = root.scrollHeight - root.clientHeight;
        if (rootOverflow > 2) {
          const trim = Math.ceil(rootOverflow / rowHeight);
          setCount((prev) => Math.max(0, prev - trim));
        }
      }
    });

    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depsKey, estimatedCount]);

  return enabled ? count : 0;
}

/**
 * Renders pure visual blank bordered rows matching the exact column widths,
 * borders, padding, and row height of real Service or Spare Parts rows.
 * No zeros, dummy item numbers, or placeholder text are printed.
 */
export function PrintBlankItemRows({
  count,
  variant,
  density,
}: {
  count: number;
  variant: "service" | "part";
  density: ReturnType<typeof getDensityClasses>;
}) {
  if (count <= 0) return null;

  return (
    <>
      {Array.from({ length: count }, (_, idx) => {
        const isLast = idx === count - 1;
        return (
          <tr
            key={`blank-${variant}-${idx}`}
            aria-hidden="true"
            className={`${isLast ? "" : "border-b border-gray-200"} ${density.tableRowText} print-blank-row`}
          >
            <td className={`${density.tableCellPad} border-r border-gray-300 text-center`}>
              &nbsp;
            </td>
            <td className={`${density.tableCellPad} border-r border-gray-300`}>
              &nbsp;
            </td>
            {variant === "part" && (
              <td className={`${density.tableCellPad} border-r border-gray-300 text-center`}>
                &nbsp;
              </td>
            )}
            <td className={`${density.tableCellPad} border-r border-gray-300 text-right`}>
              &nbsp;
            </td>
            <td className={`${density.tableCellPad} text-right`}>
              &nbsp;
            </td>
          </tr>
        );
      })}
    </>
  );
}

/**
 * Shared dynamic @media print stylesheet for both Invoices & Job Cards.
 * - Short/medium docs fill a single balanced A4 page cleanly using flexbox.
 * - Long docs flow naturally across multiple A4 pages with repeating table headers
 *   and unbroken rows / summary / signatures (zero clipping, zero blank trailing page).
 */
export const SHARED_PRINT_CSS = `
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    color-adjust: exact !important;
  }
  @media print {
    @page {
      size: A4 portrait;
      margin: 6mm;
    }
    html, body {
      background: #fff !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
    }
    .no-print, header, aside, nav, footer, button {
      display: none !important;
    }
    .print-only {
      display: block !important;
    }
    .invoice-print,
    .job-card-print,
    .invoice-print.print-only,
    .job-card-print.print-only {
      display: flex !important;
      flex-direction: column !important;
      width: 100% !important;
      box-sizing: border-box !important;
      background: #ffffff !important;
      overflow: visible !important;
    }
    .print-layout-short,
    .print-layout-medium {
      min-height: 274mm !important;
      padding: 0 !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .print-table-fill-wrapper {
      flex: 1 1 auto !important;
      display: flex !important;
      flex-direction: column !important;
    }
    .print-table-fill-wrapper .print-items-table {
      flex: 1 1 auto !important;
      height: 100% !important;
    }
    .print-layout-long {
      min-height: 0 !important;
      height: auto !important;
      max-height: none !important;
      page-break-inside: auto !important;
      break-inside: auto !important;
    }
    .print-flex-spacer {
      flex: 1 1 auto !important;
      min-height: 10mm !important;
    }
    .invoice-header,
    .job-card-header {
      display: grid !important;
      grid-template-columns: 1.2fr 0.8fr 1fr !important;
      align-items: center !important;
      gap: 12px !important;
    }
    .invoice-logo,
    .job-card-logo {
      width: 70px !important;
      max-height: 70px !important;
      height: auto !important;
      object-fit: contain !important;
      display: block !important;
      margin: 0 auto !important;
    }
    .invoice-signatures,
    .job-card-signatures {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      width: 100% !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .invoice-signatures-grid,
    .signatures-grid {
      display: grid !important;
      grid-template-columns: 1fr 1fr !important;
      gap: 32px !important;
      width: 100% !important;
    }
    .invoice-sig-box,
    .signature-box {
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .company-stamp {
      width: 65px !important;
      height: auto !important;
      object-fit: contain !important;
      display: block !important;
    }
    .company-signature {
      width: 100px !important;
      height: auto !important;
      object-fit: contain !important;
      display: block !important;
    }
    .print-items-table {
      page-break-inside: auto !important;
      break-inside: auto !important;
    }
    .print-items-table thead {
      display: table-header-group !important;
    }
    .print-items-table tfoot {
      display: table-footer-group !important;
    }
    .print-items-table tr {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .print-section-bar {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
    .print-keep-together {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .print-red {
      color: #dc2626 !important;
    }
    .print-border-black {
      border-color: #000000 !important;
    }
    .print-text-black {
      color: #000000 !important;
    }
  }
`;
