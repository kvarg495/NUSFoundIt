export type VenueData = Record<string, { category?: string | null }>;

export type MatchReason = {
    label: string;
    points: number;
};

type FoundItemInput = {
    itemName: string;
    category: string;
    description: string;
    locationFound: string;
    dateFound: string;
};

type LostItemInput = {
    itemName: string;
    category: string;
    description: string;
    locationLost: string;
    dateLost: string;
};

export type MatchDetails = {
    score: number;
    reasons: MatchReason[];
};

export function createMatchingEngine(venuesData: VenueData) {

    // generic report words add no evidence that two items match
    const ignoredWords = new Set([
        "the", "and", "for", "with", "from", "that", "this", "these", "those", "a", "an", "of", "in", "on", "at",
        "item", "items", "lost", "found", "near", "around",
    ]);
    const venueCategoryByName = new Map<string, string | null>(
        Object.entries(venuesData).map(([name, venue]) => [normalize(name), venue.category ?? null]),
    );

    function normalize(text: string): string {
        return text.toLowerCase().trim();
    }

    function getWords(text: string): string[] {
        return normalize(text).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/)
            .filter((word) => word.length >= 3 && !ignoredWords.has(word));
    }

    // count unique shared words to avoid repetition that inflates score
    function countSharedWords(textA: string, textB: string): number {
        const wordsA = new Set(getWords(textA));
        const wordsB = new Set(getWords(textB));
        return wordsA.size + wordsB.size - new Set([...wordsA, ...wordsB]).size;
    }

    // compare calendar days in DD/MM/YYYY rather than timestamps
    function parseDate(dateString: string): Date | null {
        if (!dateString) return null;
        const parts = dateString.split("/");
        if (parts.length !== 3) return null;
        const day = Number(parts[0]);
        const month = Number(parts[1]);
        const year = Number(parts[2]);
        if (!day || !month || !year) return null;
        const date = new Date(year, month - 1, day);
        date.setHours(0, 0, 0, 0);
        return date;
    }

    function getDateDifferenceInDays(lostDate: string, foundDate: string): number | null {
        const lost = parseDate(lostDate);
        const found = parseDate(foundDate);
        if (!lost || !found) return null;
        return Math.round((found.getTime() - lost.getTime()) / (24 * 60 * 60 * 1000));
    }

    function getVenueCategory(location: string): string | null {
        return venueCategoryByName.get(normalize(location)) ?? null;
    }

    function scoreCategory(foundItem: FoundItemInput, lostItem: LostItemInput): MatchReason | null {
        if (foundItem.category && lostItem.category && foundItem.category === lostItem.category) {
            return { label: "Same category", points: 3 };
        }
        return null;
    }

    function scoreLocation(foundItem: FoundItemInput, lostItem: LostItemInput): MatchReason | null {
        const lostLocation = normalize(lostItem.locationLost);
        const foundLocation = normalize(foundItem.locationFound);
        if (!lostLocation || !foundLocation) return null;
        if (lostLocation.includes(foundLocation) || foundLocation.includes(lostLocation)) {
            return { label: "Similar location", points: 2 };
        }

        const lostVenueCategory = getVenueCategory(lostLocation);
        const foundVenueCategory = getVenueCategory(foundLocation);
        // shared venue group is a weaker location signal than matching exact place names
        if (lostVenueCategory && foundVenueCategory && lostVenueCategory === foundVenueCategory) {
            return { label: "Same general location group", points: 1 };
        }
        return null;
    }

    // dynamic allocation according to length of date range
    function scoreDate(foundItem: FoundItemInput, lostItem: LostItemInput): MatchReason | null {
        const difference = getDateDifferenceInDays(lostItem.dateLost, foundItem.dateFound);
        if (difference === null) return null;

        // item found date obviously cannot occur before being lost
        if (difference < 0) return { label: "Found date is before lost date", points: -2 };
        if (difference <= 1) return { label: "Found within 1 day of lost date", points: 3 };
        if (difference <= 3) return { label: "Found within 3 days of lost date", points: 2 };
        if (difference <= 7) return { label: "Found within 1 week of lost date", points: 1 };
        if (difference > 14) return { label: "Found more than 2 weeks after lost date", points: -1 };
        return null;
    }

    function scoreItemName(foundItem: FoundItemInput, lostItem: LostItemInput): MatchReason | null {
        const sharedWords = countSharedWords(foundItem.itemName, lostItem.itemName);
        return sharedWords > 0 ? { label: "Shared item name keywords", points: sharedWords * 2 } : null;
    }

    function scoreDescription(foundItem: FoundItemInput, lostItem: LostItemInput): MatchReason | null {
        const sharedWords = countSharedWords(foundItem.description, lostItem.description);
        return sharedWords > 0 ? { label: "Shared item description keywords", points: sharedWords } : null;
    }

    // preserve reasons to show it on item pages when explaining total score
    function getMatchDetails(foundItem: FoundItemInput, lostItem: LostItemInput): MatchDetails {
        const reasons = [
            scoreCategory(foundItem, lostItem),
            scoreLocation(foundItem, lostItem),
            scoreDate(foundItem, lostItem),
            scoreItemName(foundItem, lostItem),
            scoreDescription(foundItem, lostItem),
        ].filter((reason): reason is MatchReason => reason !== null);
        return { score: reasons.reduce((score, reason) => score + reason.points, 0), reasons };
    }

    return {
        getMatchDetails,
        getMatchScore: (foundItem: FoundItemInput, lostItem: LostItemInput) => getMatchDetails(foundItem, lostItem).score,
    };
}
