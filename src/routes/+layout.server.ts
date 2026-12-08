import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	// Speed Insights only has an endpoint on Vercel; the local Node server would
	// just 404 on its script, so the client skips it there.
	return { locale: locals.locale, speedInsights: process.env.VERCEL === '1' };
};
