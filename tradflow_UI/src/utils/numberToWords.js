const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function convertLessThanThousand(num) {
  let str = "";
  if (num >= 100) {
    str += ONES[Math.floor(num / 100)] + " Hundred ";
    num %= 100;
  }
  if (num >= 20) {
    str += TENS[Math.floor(num / 10)] + (num % 10 !== 0 ? "-" + ONES[num % 10] : "") + " ";
  } else if (num > 0) {
    str += ONES[num] + " ";
  }
  return str.trim();
}

/**
 * Converts a numeric amount to Indian English Words (Lakhs & Crores)
 * e.g. 125345.50 -> "INR One Lakh Twenty-Five Thousand Three Hundred Forty-Five and Fifty Paise Only"
 */
export function amountInWords(amount) {
  const num = Number(amount);
  if (isNaN(num) || num === 0) return "Zero Rupees Only";

  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const rupees = Math.floor(absNum);
  const paise = Math.round((absNum - rupees) * 100);

  if (rupees === 0 && paise === 0) return "Zero Rupees Only";

  let words = "";

  // Indian Numbering System:
  // Crores (>= 1,00,00,000)
  // Lakhs (>= 1,00,000)
  // Thousands (>= 1,000)
  // Hundreds / Units (< 1,000)

  let remaining = rupees;

  const crores = Math.floor(remaining / 10000000);
  remaining %= 10000000;

  const lakhs = Math.floor(remaining / 100000);
  remaining %= 100000;

  const thousands = Math.floor(remaining / 1000);
  remaining %= 1000;

  const hundreds = remaining;

  if (crores > 0) {
    words += convertLessThanThousand(crores) + " Crore ";
  }
  if (lakhs > 0) {
    words += convertLessThanThousand(lakhs) + " Lakh ";
  }
  if (thousands > 0) {
    words += convertLessThanThousand(thousands) + " Thousand ";
  }
  if (hundreds > 0) {
    words += convertLessThanThousand(hundreds) + " ";
  }

  words = words.trim();
  if (words) {
    words = (isNegative ? "Minus " : "") + words + " Rupees";
  }

  if (paise > 0) {
    const paiseWords = convertLessThanThousand(paise);
    if (words) {
      words += " and " + paiseWords + " Paise";
    } else {
      words = (isNegative ? "Minus " : "") + paiseWords + " Paise";
    }
  }

  return (words ? words + " Only" : "Zero Rupees Only").replace(/\s+/g, " ");
}

