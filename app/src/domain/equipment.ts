import type { Equipment, Loan } from "./app-types";

export const maxEquipmentQuantity = 10000;
export const equipmentQuantityError = (
	total: number,
	onLoan: number,
): string | undefined => {
	if (!Number.isSafeInteger(total) || total < 1 || total > maxEquipmentQuantity)
		return `Quantity must be a whole number from 1 to ${maxEquipmentQuantity.toLocaleString("en-CA")}.`;
	if (total < onLoan)
		return `Return borrowed items before reducing quantity below ${onLoan}.`;
	return undefined;
};
export const equipmentStock = (
	item: Equipment,
	loans: readonly Loan[],
): { total: number; onLoan: number; available: number } => {
	const total = item.quantity ?? 1;
	const onLoan = loans.filter(
		(loan) => loan.itemId === item.id && !loan.returned,
	).length;
	return {
		total,
		onLoan,
		available: item.condition === "ready" ? Math.max(0, total - onLoan) : 0,
	};
};

export const validateEquipment = (
	item: Equipment,
	loans: readonly Loan[],
): void => {
	if (!item.name.trim()) throw new Error("Add an item name.");
	const { total, onLoan } = equipmentStock(item, loans);
	const error = equipmentQuantityError(total, onLoan);
	if (error) throw new Error(error);
};
