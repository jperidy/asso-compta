export interface MonthSummary {
	done: number;
	/** Past days planned and not entered */
	missing: number;
	/** Still to come */
	planned: number;
}
