"use client";

import { useRef } from "react";
import type { JobCardWithRelations } from "@/types/database";
import { formatAmount, formatCurrency, formatDate, resolveDocumentFinancials } from "@/lib/utils";
import { useWorkspace } from "@/lib/context/workspace-context";
import {
  cleanOptionalText,
  estimateFillerRowCount,
  getDensityClasses,
  getPrintDensityMode,
  PrintBillingSummary,
  PrintBlankItemRows,
  PrintInfoField,
  PrintInfoGrid,
  PrintSignatureBlock,
  PrintTermsBlock,
  resolvePrintVisibility,
  SHARED_PRINT_CSS,
  useDynamicFillerRowCount,
} from "@/components/print/print-layout-shared";

interface JobCardPrintViewProps {
  jobCard: JobCardWithRelations;
  isForPdf?: boolean;
}

export function JobCardPrintView({ jobCard, isForPdf = false }: JobCardPrintViewProps) {
  const { currentWorkspace } = useWorkspace();
  if (!jobCard) return null;

  const companyTrn = cleanOptionalText(
    (jobCard as any)?.workspace?.trn_number ||
      (jobCard as any)?.workspace?.trn ||
      currentWorkspace?.trn_number ||
      (currentWorkspace as any)?.trn
  );
  const rawItems = jobCard.items || [];

  // 1. Separate actual services and spare parts
  const serviceItems = rawItems
    .filter((it) => it.item_type === "service" || !it.item_type)
    .map((it) => {
      const q = Number(it.quantity) || 1;
      const p = Number(it.unit_price) || 0;
      const l = Number(it.labour_charge) || 0;
      const amount = Number(it.total_price) || q * p + l;
      return {
        id: it.id,
        title: it.description || "Service",
        unitPrice: p,
        labourCharge: l,
        amount,
      };
    });

  const sparePartItems = rawItems
    .filter((it) => it.item_type === "part")
    .map((it) => {
      const q = Number(it.quantity) || 1;
      const p = Number(it.unit_price) || 0;
      const amount = Number(it.total_price) || q * p;
      return {
        id: it.id,
        title: it.description || "Spare Part",
        quantity: q,
        unitPrice: p,
        amount,
      };
    });

  // Calculate totals using persisted record as single source of truth
  const servicesTotal = serviceItems.reduce((sum, s) => sum + s.amount, 0);
  const sparePartsTotal = sparePartItems.reduce((sum, p) => sum + p.amount, 0);
  const calculatedSubtotal = servicesTotal + sparePartsTotal;

  const {
    subtotal,
    discount,
    discountLabel,
    vatLabel,
    vatAmount,
    total: grandTotal,
    paid: totalPaid,
    balance: pendingBalance,
  } = resolveDocumentFinancials(jobCard as any, calculatedSubtotal);

  const visibility = resolvePrintVisibility({
    servicesCount: serviceItems.length,
    sparePartsCount: sparePartItems.length,
    discount,
    vatAmount,
  });

  // Invoice Number (starting from 1066 sequence)
  const invoiceNumber = jobCard.invoice_number
    ? String(jobCard.invoice_number)
    : (jobCard.job_card_number || "").replace(/^JC-/, "") || "1066";

  // Payment Status & Color Logic
  const rawPaymentStatus =
    jobCard.payment_status ||
    (pendingBalance === 0 && grandTotal > 0
      ? "Paid"
      : totalPaid > 0
      ? "Partial"
      : "Pending");
  const paymentStatus = String(rawPaymentStatus).replace(/_/g, " ");
  const isPaid =
    (/cash|bank\s*transfer|credit\s*card|paid/i.test(paymentStatus) && pendingBalance === 0) ||
    (pendingBalance === 0 && grandTotal > 0);
  const isPartial = totalPaid > 0 && pendingBalance > 0;
  const paymentColorHex = isPaid ? "#16a34a" : isPartial ? "#d97706" : "#dc2626";
  const paymentBgHex = isPaid ? "#f0fdf4" : isPartial ? "#fffbeb" : "#fef2f2";

  const vehicleMileage =
    jobCard.mileage_in && Number(jobCard.mileage_in) > 0
      ? `${Number(jobCard.mileage_in).toLocaleString()} KM`
      : jobCard.vehicle?.mileage && Number(jobCard.vehicle.mileage) > 0
      ? `${Number(jobCard.vehicle.mileage).toLocaleString()} KM`
      : "";

  const totalItemCount = serviceItems.length + sparePartItems.length;
  const layoutMode = getPrintDensityMode(totalItemCount);
  const density = getDensityClasses(layoutMode);
  const isMultiPage = layoutMode === "long";

  // Strictly populated Customer & Document info fields
  const customerName = cleanOptionalText(jobCard.customer?.name) || "Cash Customer";
  const companyName = cleanOptionalText(jobCard.customer?.company_name);
  const customerTrn = cleanOptionalText(jobCard.customer?.trn_number);
  const customerPhone = cleanOptionalText(jobCard.customer?.mobile);
  const customerAddress = cleanOptionalText(jobCard.customer?.address);
  const formattedDate = formatDate(jobCard.date || jobCard.created_at);

  const leftInfoFields: PrintInfoField[] = [
    { label: "Customer Name", value: customerName, bold: true },
    ...(companyName ? [{ label: "Company", value: companyName }] : []),
    ...(customerTrn ? [{ label: "TRN No", value: customerTrn, mono: true }] : []),
    ...(customerPhone ? [{ label: "Phone", value: customerPhone, mono: true }] : []),
    ...(customerAddress ? [{ label: "Address / City", value: customerAddress }] : []),
    { label: "Job Card No", value: String(jobCard.job_card_number || "—"), mono: true, bold: true },
    { label: "Invoice No", value: invoiceNumber, mono: true },
    { label: "Payment Status", value: paymentStatus, bold: true, uppercase: true },
    { label: "Date", value: formattedDate, mono: true, bold: true },
  ];

  // Strictly populated Vehicle fields
  const vehMake = cleanOptionalText(jobCard.vehicle?.make);
  const vehModel = cleanOptionalText(jobCard.vehicle?.model);
  const vehYear = cleanOptionalText(jobCard.vehicle?.year);
  const vehColor = cleanOptionalText(jobCard.vehicle?.color);
  const vehVin = cleanOptionalText(jobCard.vehicle?.chassis_vin);
  const vehReg = cleanOptionalText(jobCard.vehicle?.registration_number);

  const rightInfoFields: PrintInfoField[] = [
    ...(vehMake ? [{ label: "Vehicle", value: vehMake, bold: true }] : []),
    ...(vehModel ? [{ label: "Model", value: vehModel, bold: true }] : []),
    ...(vehYear ? [{ label: "Year", value: vehYear, mono: true }] : []),
    ...(vehColor ? [{ label: "Color", value: vehColor }] : []),
    ...(vehVin ? [{ label: "Chassis / VIN", value: vehVin, mono: true, small: true }] : []),
    ...(vehReg ? [{ label: "Registration", value: vehReg, mono: true, bold: true }] : []),
    ...(vehicleMileage ? [{ label: "Mileage", value: vehicleMileage, mono: true }] : []),
  ];

  const complaintText = cleanOptionalText(jobCard.customer_complaint);
  const fullWidthFields: PrintInfoField[] = complaintText
    ? [{ label: "Complaint", value: complaintText }]
    : [];

  const showBothCategories = visibility.showServices && visibility.showSpareParts;
  const fillTarget: "service" | "part" | null = visibility.showSpareParts
    ? "part"
    : visibility.showServices
    ? "service"
    : null;

  const paymentMethodValue =
    (jobCard as any).payment_method || (jobCard as any).advance_payment_method;

  const estimatedBlankRows = estimateFillerRowCount({
    layoutMode,
    leftInfoCount: leftInfoFields.length,
    rightInfoCount: rightInfoFields.length,
    fullWidthInfoCount: fullWidthFields.length,
    serviceCount: serviceItems.length,
    partCount: sparePartItems.length,
    showDiscount: visibility.showDiscount,
    showVat: visibility.showVat,
    paymentCount: 0,
    hasStampAndSignature: false,
    hasPaymentMethod: Boolean(cleanOptionalText(paymentMethodValue)),
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const fillerTableRef = useRef<HTMLTableElement | null>(null);
  const blankRowCount = useDynamicFillerRowCount(
    rootRef,
    fillerTableRef,
    estimatedBlankRows,
    !isMultiPage && fillTarget !== null,
    `${jobCard.id || jobCard.job_card_number}-${serviceItems.length}-${sparePartItems.length}-${visibility.showDiscount}-${visibility.showVat}`
  );

  const pdfMinHeight = isForPdf && !isMultiPage ? "1090px" : undefined;

  return (
    <div
      ref={rootRef}
      className={
        isForPdf
          ? `job-card-print print-layout-${layoutMode} bg-white text-black leading-tight font-sans ${density.rootText} flex flex-col`
          : `job-card-print print-layout-${layoutMode} print-only hidden print:flex flex-col bg-white text-black leading-tight font-sans ${density.rootText}`
      }
      style={{
        boxSizing: "border-box",
        width: isForPdf ? "794px" : "100%",
        minHeight: pdfMinHeight,
        maxWidth: "100%",
        margin: "0 auto",
        padding: isForPdf ? (layoutMode === "short" ? "20px 24px" : "16px 20px") : undefined,
        backgroundColor: "#ffffff",
      }}
    >
      <style jsx global>{SHARED_PRINT_CSS}</style>

      {/* ─── 1. Company Header & Job Card Details ─── */}
      <div
        className={`border-2 border-black ${density.headerPad} ${density.sectionGap} bg-white job-card-header grid grid-cols-[1.2fr_0.8fr_1fr] items-center gap-3 print-keep-together`}
        data-pdf-avoid="true"
      >
        <div className="text-left leading-tight">
          <h1
            className="text-[12px] font-black uppercase tracking-tight leading-snug mb-1 print-red"
            style={{ color: "#dc2626" }}
          >
            ATIQ JEHAN AUTO REPAIR &amp;
            <br />
            USED SPARE PARTS L.L.C.
          </h1>
          <p className="text-[8px] font-semibold text-gray-800 uppercase tracking-tight">
            AL DHAFRA REGION, MADINAT ZAYED
            <br />
            MZE16, ST 04
          </p>
          <div className="text-[8px] font-bold text-black mt-1">
            <span className="font-semibold text-gray-700 mr-1">CONTACT:</span>
            <span className="font-mono text-black mr-2">+971-501233517</span>
            <span className="font-mono text-black">+971-501517497</span>
          </div>
          {companyTrn ? (
            <p className="text-[7.5px] font-mono text-gray-700 mt-0.5">TRN: {companyTrn}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-center px-2">
          <img
            src="/atiq-jehan-logo.png"
            alt="ATIQ JEHAN Auto Repair"
            className="job-card-logo"
            style={{ width: "70px", maxHeight: "70px", objectFit: "contain" }}
          />
        </div>

        <div className="text-right flex flex-col items-end justify-center leading-tight">
          <h2
            className="text-base font-black tracking-widest uppercase mb-1 print-red"
            style={{ color: "#dc2626" }}
          >
            JOB CARD
          </h2>
          <div
            className="border-2 border-black px-3 py-1 font-bold text-[9.5px] whitespace-nowrap bg-white text-black mb-1 print-border-black print-text-black"
            style={{ color: "#000000", borderColor: "#000000", backgroundColor: "#ffffff" }}
          >
            INVOICE NO:{" "}
            <span
              className="font-mono font-black text-xs ml-1 text-black print-text-black"
              style={{ color: "#000000" }}
            >
              {invoiceNumber}
            </span>
          </div>
          <div className="text-[8px] font-semibold text-gray-700">
            DATE: <span className="font-mono text-black font-bold">{formattedDate}</span>
          </div>
          <div className="text-[8px] font-semibold text-gray-700 mt-0.5">
            JOB CARD NO:{" "}
            <span className="font-mono text-black font-bold">{jobCard.job_card_number}</span>
          </div>
        </div>
      </div>

      {/* ─── 2. Conditional Customer & Vehicle Information ─── */}
      <PrintInfoGrid
        leftFields={leftInfoFields}
        rightFields={rightInfoFields}
        fullWidthFields={fullWidthFields}
        density={density}
        sectionGap={density.sectionGap}
      />

      {/* ─── 3. Services Table (Hidden when no services added) ─── */}
      {visibility.showServices && (
        <div
          className={`border border-black ${density.sectionGap} bg-white ${
            fillTarget === "service" && !isMultiPage
              ? "flex-1 flex flex-col print-table-fill-wrapper"
              : ""
          }`}
        >
          <div
            className="bg-gray-800 text-white px-2.5 py-1.5 font-bold uppercase text-[8.5px] tracking-wider flex justify-between print-section-bar"
            data-pdf-avoid="true"
          >
            <span>
              {showBothCategories
                ? "1. Labor & Workshop Services"
                : "Labor & Workshop Services"}
            </span>
            <span className="font-mono font-normal">
              Subtotal: {formatCurrency(servicesTotal)}
            </span>
          </div>
          <table
            ref={fillTarget === "service" ? fillerTableRef : undefined}
            className={`w-full table-fixed border-collapse text-left print-items-table ${
              fillTarget === "service" && !isMultiPage ? "flex-1" : ""
            }`}
            style={{ width: "100%", tableLayout: "fixed" }}
          >
            <colgroup>
              <col style={{ width: "7%" }} />
              <col style={{ width: "61%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "16%" }} />
            </colgroup>
            <thead>
              <tr
                className={`bg-gray-100 border-b border-black ${density.tableHeaderText} font-bold text-gray-700`}
                data-pdf-avoid="true"
              >
                <th className="py-1.5 px-2 border-r border-gray-300 text-center">S.NO</th>
                <th className="py-1.5 px-2.5 border-r border-gray-300">SERVICE DETAILS</th>
                <th className="py-1.5 px-2 border-r border-gray-300 text-right">RATE (AED)</th>
                <th className="py-1.5 px-2.5 text-right">AMOUNT (AED)</th>
              </tr>
            </thead>
            <tbody>
              {serviceItems.map((s, idx) => (
                <tr
                  key={s.id || idx}
                  className={`${
                    idx === serviceItems.length - 1 && !(fillTarget === "service" && blankRowCount > 0)
                      ? ""
                      : "border-b border-gray-200"
                  } ${density.tableRowText}`}
                  data-pdf-avoid="true"
                >
                  <td className={`${density.tableCellPad} border-r border-gray-300 text-center font-mono`}>
                    {idx + 1}
                  </td>
                  <td className={`${density.tableCellPad} border-r border-gray-300 font-medium break-words`}>
                    {s.title}
                  </td>
                  <td className={`${density.tableCellPad} border-r border-gray-300 text-right font-mono`}>
                    {formatAmount(s.unitPrice)}
                  </td>
                  <td className={`${density.tableCellPad} text-right font-mono font-bold`}>
                    {formatAmount(s.amount)}
                  </td>
                </tr>
              ))}
              {fillTarget === "service" && blankRowCount > 0 && (
                <PrintBlankItemRows count={blankRowCount} variant="service" density={density} />
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── 3B. Spare Parts Table (Hidden when no spare parts added) ─── */}
      {visibility.showSpareParts && (
        <div
          className={`border border-black ${density.sectionGap} bg-white ${
            fillTarget === "part" && !isMultiPage
              ? "flex-1 flex flex-col print-table-fill-wrapper"
              : ""
          }`}
        >
          <div
            className="bg-gray-800 text-white px-2.5 py-1.5 font-bold uppercase text-[8.5px] tracking-wider flex justify-between print-section-bar"
            data-pdf-avoid="true"
          >
            <span>
              {showBothCategories
                ? "2. Spare Parts & Materials Used"
                : "Spare Parts & Materials Used"}
            </span>
            <span className="font-mono font-normal">
              Subtotal: {formatCurrency(sparePartsTotal)}
            </span>
          </div>
          <table
            ref={fillTarget === "part" ? fillerTableRef : undefined}
            className={`w-full table-fixed border-collapse text-left print-items-table ${
              fillTarget === "part" && !isMultiPage ? "flex-1" : ""
            }`}
            style={{ width: "100%", tableLayout: "fixed" }}
          >
            <colgroup>
              <col style={{ width: "7%" }} />
              <col style={{ width: "51%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "16%" }} />
            </colgroup>
            <thead>
              <tr
                className={`bg-gray-100 border-b border-black ${density.tableHeaderText} font-bold text-gray-700`}
                data-pdf-avoid="true"
              >
                <th className="py-1.5 px-2 border-r border-gray-300 text-center">S.NO</th>
                <th className="py-1.5 px-2.5 border-r border-gray-300">
                  PART / MATERIAL DESCRIPTION
                </th>
                <th className="py-1.5 px-2 border-r border-gray-300 text-center">QTY</th>
                <th className="py-1.5 px-2 border-r border-gray-300 text-right">UNIT PRICE</th>
                <th className="py-1.5 px-2.5 text-right">TOTAL (AED)</th>
              </tr>
            </thead>
            <tbody>
              {sparePartItems.map((p, idx) => (
                <tr
                  key={p.id || idx}
                  className={`${
                    idx === sparePartItems.length - 1 && !(fillTarget === "part" && blankRowCount > 0)
                      ? ""
                      : "border-b border-gray-200"
                  } ${density.tableRowText}`}
                  data-pdf-avoid="true"
                >
                  <td className={`${density.tableCellPad} border-r border-gray-300 text-center font-mono`}>
                    {idx + 1}
                  </td>
                  <td className={`${density.tableCellPad} border-r border-gray-300 font-medium break-words`}>
                    {p.title}
                  </td>
                  <td className={`${density.tableCellPad} border-r border-gray-300 text-center font-mono font-bold`}>
                    {p.quantity}
                  </td>
                  <td className={`${density.tableCellPad} border-r border-gray-300 text-right font-mono`}>
                    {formatAmount(p.unitPrice)}
                  </td>
                  <td className={`${density.tableCellPad} text-right font-mono font-bold`}>
                    {formatAmount(p.amount)}
                  </td>
                </tr>
              ))}
              {fillTarget === "part" && blankRowCount > 0 && (
                <PrintBlankItemRows count={blankRowCount} variant="part" density={density} />
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── Flexible Spacer only if document has zero items at all ─── */}
      {!isMultiPage && fillTarget === null && (
        <div
          className="print-flex-spacer flex-1"
          style={{ minHeight: layoutMode === "short" ? "40px" : "16px" }}
          aria-hidden="true"
        />
      )}

      {/* ─── Bottom Anchored Footer Group: Terms → Billing Summary → Signatures ─── */}
      <div className={isMultiPage ? "w-full mt-2" : "w-full mt-auto"}>
        {/* ─── 5. Terms & Conditions ─── */}
        <PrintTermsBlock density={density} sectionGap={density.sectionGap} />

        {/* ─── 6 & 7. Keep Billing Summary + Signatures Together ─── */}
        <div className="w-full print-keep-together" data-pdf-avoid="true">
          <PrintBillingSummary
            servicesTotal={servicesTotal}
            sparePartsTotal={sparePartsTotal}
            subtotal={subtotal}
            discount={discount}
            discountLabel={discountLabel}
            vatLabel={vatLabel}
            vatAmount={vatAmount}
            total={grandTotal}
            paid={totalPaid}
            balance={pendingBalance}
            visibility={visibility}
            paymentStatusText={paymentStatus}
            paymentColorHex={paymentColorHex}
            paymentBgHex={paymentBgHex}
            paymentMethod={(jobCard as any).payment_method || (jobCard as any).advance_payment_method}
            density={density}
            sectionGap={density.sectionGap}
          />

          <PrintSignatureBlock
            variant="job_card"
            density={density}
            showStampAndSignature={false}
          />
        </div>
      </div>
    </div>
  );
}

export default JobCardPrintView;
