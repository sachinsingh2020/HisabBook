import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ExportTx {
  date: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  note: string;
  createdByName: string;
  status: "active" | "voided";
  editCount: number;
}

export function exportTransactionsToCSV(rows: ExportTx[], workspaceName: string) {
  const headers = ["Date", "Type", "Category", "Amount (INR)", "Note", "Created By", "Status", "Edits"];
  const csvRows = [
    headers.join(","),
    ...rows.map((r) =>
      [
        new Date(r.date).toISOString().slice(0, 10),
        r.type.toUpperCase(),
        `"${r.category.replace(/"/g, '""')}"`,
        r.amount,
        `"${(r.note || "").replace(/"/g, '""')}"`,
        `"${r.createdByName.replace(/"/g, '""')}"`,
        r.status,
        r.editCount,
      ].join(",")
    ),
  ];

  const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${workspaceName.replace(/\s+/g, "_")}_Hisab_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTransactionsToPDF(rows: ExportTx[], workspaceName: string) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(`${workspaceName} — HisabBook Report`, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString("en-IN")}`, 14, 22);

  const activeRows = rows.filter((r) => r.status === "active");
  const totalIn = activeRows.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);
  const totalOut = activeRows.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);

  doc.setTextColor(0);
  doc.text(
    `Total Income: Rs. ${totalIn.toLocaleString("en-IN")}   |   Total Expense: Rs. ${totalOut.toLocaleString("en-IN")}   |   Net: Rs. ${(totalIn - totalOut).toLocaleString("en-IN")}`,
    14,
    29
  );

  autoTable(doc, {
    startY: 34,
    head: [["Date", "Type", "Category", "Amount (Rs.)", "Note", "By", "Status"]],
    body: rows.map((r) => [
      new Date(r.date).toLocaleDateString("en-IN"),
      r.type === "income" ? "Income" : "Expense",
      r.category,
      r.amount.toLocaleString("en-IN"),
      r.note || "-",
      r.createdByName,
      r.status === "voided" ? "VOID" : `OK${r.editCount > 0 ? ` (${r.editCount}e)` : ""}`,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 118, 110] },
  });

  doc.save(`${workspaceName.replace(/\s+/g, "_")}_Hisab_${new Date().toISOString().slice(0, 10)}.pdf`);
}
