import venuesData from "../../supabase/functions/_shared/venues.json";
import { createMatchingEngine } from "../../supabase/functions/_shared/matching";
import { FoundItem, LostItem, MatchedFoundItem, MatchedLostItem } from "../types/items";

// hiding weak matches reduce in-app clutter. Telegram alerts still use each subscriber's own threshold. 
const MIN_MATCH_SCORE = 4;

// keep frontend match scores aligned with Edge Function alerts. 
const matchingEngine = createMatchingEngine(venuesData);

export const getMatchDetails = matchingEngine.getMatchDetails;

export function getMatchScore(foundItem: FoundItem, lostItem: LostItem): number {
    return matchingEngine.getMatchScore(foundItem, lostItem);
}

// supabase reports currently omit status, so missing values remain matchable by default. 
function isMatchableStatus(status?: string): boolean {
    const normalizedStatus = status?.toLowerCase() ?? "active";
    return normalizedStatus === "active" || normalizedStatus === "claimed";
}

export function getPossibleFoundMatches(lostItem: LostItem, foundItems: FoundItem[]): MatchedFoundItem[] {
    return foundItems
        .filter((foundItem) => isMatchableStatus(foundItem.status))
        .map((foundItem) => {
            const matchDetails = getMatchDetails(foundItem, lostItem);
            return {
                ...foundItem,
                matchScore: matchDetails.score,
                matchReasons: matchDetails.reasons,
            };
        })
        .filter((item) => item.matchScore >= MIN_MATCH_SCORE)
        .sort((a, b) => b.matchScore - a.matchScore);
}

export function getPossibleLostMatches(foundItem: FoundItem, lostItems: LostItem[]): MatchedLostItem[] {
    return lostItems
        .filter((lostItem) => isMatchableStatus(lostItem.status))
        .map((lostItem) => {
            const matchDetails = getMatchDetails(foundItem, lostItem);
            return {
                ...lostItem,
                matchScore: matchDetails.score,
                matchReasons: matchDetails.reasons,
            };
        })
        .filter((item) => item.matchScore >= MIN_MATCH_SCORE)
        .sort((a, b) => b.matchScore - a.matchScore);
}
