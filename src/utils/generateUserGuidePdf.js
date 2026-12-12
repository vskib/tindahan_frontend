const FILE_NAME = 'TindaFlow-User-Guide.pdf';
const LEFT = 18;

const sections = [
  {
    title: 'Getting Started & Dashboard (Buod)',
    intro: 'Start each day by signing in with your store account. The dashboard gives you a quick view of how the tindahan is doing.',
    bullets: [
      'Set starting counter cash (Puhunan sa Kaha), check expected cash, and enter the physical cash count when closing.',
      'Check daily sales (Benta), low-stock, and out-of-stock alerts so popular items are ready for customers.',
      'Check the store status before serving customers. If you cannot sign in, ask the store owner to confirm your account.',
    ],
  },
  {
    title: 'Making a Sale / Checkout (Benta / POS)',
    intro: 'Open the POS screen and add each item to the cart. Confirm the quantities and total before collecting payment.',
    bullets: [
      'Find products by name, browse category pills, choose Mga paborito (Favorites), or scan a barcode when available.',
      'Use Mabilis na dagdag / sariling halaga (PHP amount) for unbarcoded or custom-priced items such as yelo, bawang, and tingi.',
      'For Cash, choose a quick preset bill (PHP 20, PHP 50, PHP 100, PHP 200, PHP 500, or PHP 1,000) or enter the amount received. Check Sukli (change) before completing the sale.',
      'Choose GCash / Maya for e-wallet payments, and confirm the customer has completed the transfer.',
      'Choose Utang / Lista only for an existing customer tab. Confirm the right customer before charging the order.',
      'No internet? Keep selling. Sales stay on the device and upload by themselves later. Open the app and sign in once with internet first.',
    ],
  },
  {
    title: 'Managing Utang / Customer Credit (Utang / Lista)',
    intro: 'Customer tabs help you keep track of credit and payments. Record each transaction promptly so the balance stays accurate.',
    bullets: [
      'Add a customer tab with the customer name and any helpful contact details.',
      'At checkout, select the customer and charge the order to Utang / Lista.',
      'Open the customer record to review unpaid balances and transaction details.',
      'Use Send reminder to copy or share a polite message with the remaining balance.',
      'Tap Record payment for a Hulog. It pays the oldest sale first. To pay for one sale only, choose Pay only this sale.',
    ],
  },
  {
    title: 'Managing Products & Inventory (Mga Produkto & Imbentaryo)',
    intro: 'Keep product names, prices, and stock counts up to date to make checkout faster and stock alerts useful.',
    bullets: [
      'Add new items with a clear name, selling price, and available stock. Add a barcode or category when relevant.',
      'Set a stock threshold for each item so low-stock alerts appear before you run out.',
      'When a delivery arrives, update the item quantity in inventory to record the restock.',
      'Add an expiry date to products that spoil. Inventory lists anything that expires within 30 days.',
      'Review low-stock items regularly and correct stock counts when you find a mismatch.',
    ],
  },
  {
    title: 'Sales History & Account (Kasaysayan ng Benta)',
    intro: 'Look up completed transactions by date, then generate a Today, This Week, This Month, or custom report. Print it, or download it as PDF or Excel, in portrait or landscape.',
    bullets: [
      'Review past receipts and transactions by date, and open a sale to confirm its items and payment details.',
      'To cancel a wrong sale, open it and choose Void sale. Cashiers need the owner to type their PIN.',
      'When you take cash home or pay a supplier from the drawer, record it in Cash & Expenses with Cash in or out, so the count stays correct.',
      'The owner can download a backup of all records in My account. Do this every week and keep the file in a safe place.',
      'Set a PIN in My account. Cashiers can then use Switch on a shared phone without typing a password.',
      'Use the Account page to manage store owner account details. Keep sign-in information private and ask the owner for help when account access needs to change.',
    ],
  },
];

export async function generateUserGuidePdf() {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ format: 'a4', unit: 'mm' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const right = pageWidth - LEFT;
  const contentBottom = pageHeight - 29;
  let y = 0;

  const addContinuationPage = () => {
    doc.addPage();
    doc.setFillColor(21, 128, 61);
    doc.rect(0, 0, pageWidth, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('TindaFlow | POS & Inventory User Guide', LEFT, 15);
    doc.setDrawColor(226, 232, 240);
    doc.line(LEFT, 20, right, 20);
    y = 29;
  };

  const ensureSpace = (height) => {
    if (y + height > contentBottom) addContinuationPage();
  };

  const addParagraph = (text, options = {}) => {
    const { bullet = false, color = [51, 65, 85], fontSize = 10 } = options;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    const textX = bullet ? LEFT + 6 : LEFT;
    const lines = doc.splitTextToSize(text, right - textX);
    const lineHeight = 5;
    const height = lines.length * lineHeight;
    ensureSpace(height + (bullet ? 2 : 0));
    doc.setTextColor(...color);
    if (bullet) {
      doc.setFillColor(21, 128, 61);
      doc.circle(LEFT + 1.5, y - 1.1, 0.8, 'F');
    }
    doc.text(lines, textX, y);
    y += height + (bullet ? 2 : 4);
  };

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 59, 'F');
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, pageWidth, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text('TindaFlow', LEFT, 25);
  doc.setFontSize(13);
  doc.text('POS & Inventory User Guide', LEFT, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text('A quick-start manual for sari-sari store owners and cashiers', LEFT, 44);
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(1);
  doc.line(LEFT, 53, LEFT + 34, 53);
  y = 72;

  sections.forEach((section, index) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${String(index + 1).padStart(2, '0')}  ${section.title}`, LEFT, y);
    y += 7;
    addParagraph(section.intro);
    section.bullets.forEach((bullet) => addParagraph(bullet, { bullet: true }));
    y += 2;
  });

  const tip = 'Store tip: Count cash and check stock at closing time. Record every sale and every Hulog so tomorrow starts with clear numbers.';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const tipLines = doc.splitTextToSize(tip, right - LEFT - 12);
  const tipHeight = Math.max(22, tipLines.length * 4.8 + 12);
  ensureSpace(tipHeight + 3);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(LEFT, y, right - LEFT, tipHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(21, 128, 61);
  doc.text('A helpful store tip', LEFT + 6, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(tipLines, LEFT + 6, y + 13);

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(LEFT, pageHeight - 18, right, pageHeight - 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('TindaFlow | Quick Start Guide', LEFT, pageHeight - 12);
    doc.text(`Page ${page} of ${pageCount}`, right, pageHeight - 12, { align: 'right' });
  }

  doc.save(FILE_NAME);
}
