import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, globalStyles, spacing } from "../../styles/globalStyles";
import { useAuth } from "../../contexts/AuthContext";
import { fetchMyReports } from "../../services/itemsService";
import type { FoundItem, LostItem } from "../../types/items";

type ProfileSection = "found" | "lost" | "alerts";

const previewNusnetId = "E1234567";
const previewPhoneNumber = "91234567";
const previewTelegramUsername = "@nusfoundit_demo";

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [selectedSection, setSelectedSection] = useState<ProfileSection>("found");
  const [showSignedInPreview, setShowSignedInPreview] = useState(false);
  const [reports, setReports] = useState<(FoundItem | LostItem)[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const isPreview = !user && __DEV__ && showSignedInPreview;
  const isSignedIn = Boolean(user) || isPreview;

  useEffect(() => {
    if (!user || selectedSection === "alerts") {
      setReports([]);
      setLoadingReports(false);
      setReportsError("");
      return;
    }

    let isMounted = true;
    setLoadingReports(true);
    setReportsError("");
    void fetchMyReports(selectedSection).then((items) => {
      if (isMounted) setReports(items);
    }).catch((error) => {
      if (isMounted) setReportsError(error instanceof Error ? error.message : "Could not load your reports.");
    }).finally(() => {
      if (isMounted) setLoadingReports(false);
    });
    return () => { isMounted = false; };
  }, [selectedSection, user]);

  return (
    <SafeAreaView edges={["top"]} style={globalStyles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ProfileDetails
          isSignedIn={isSignedIn}
          isPreview={isPreview}
          nusnetId={user?.email?.split("@")[0].toUpperCase() ?? previewNusnetId}
        />

        <View style={styles.sectionTabs}>
          <ProfileTab
            label="Found Reports"
            selected={selectedSection === "found"}
            selectedColor={colors.logoMain}
            onPress={() => setSelectedSection("found")}
          />
          <ProfileTab
            label="Lost Reports"
            selected={selectedSection === "lost"}
            selectedColor={colors.logoSecondary}
            onPress={() => setSelectedSection("lost")}
          />
          <ProfileTab
            label="Match Alerts"
            selected={selectedSection === "alerts"}
            selectedColor={colors.logoAccent}
            onPress={() => setSelectedSection("alerts")}
          />
        </View>

        <View style={styles.sectionContent}>
          {isSignedIn ? (
            <>
              {selectedSection === "alerts" ? (
                <Text style={styles.emptyStateText}>Match alert settings are managed from each item’s details page.</Text>
              ) : loadingReports ? (
                <Text style={styles.emptyStateText}>Loading your reports…</Text>
              ) : reportsError ? (
                <Text style={styles.emptyStateText}>{reportsError}</Text>
              ) : reports.length ? (
                reports.map((report) => (
                  <Pressable
                    key={report.id}
                    onPress={() => router.push({ pathname: "/item-details", params: { type: selectedSection, id: report.id } })}
                    style={styles.reportCard}
                  >
                    <Text style={styles.reportName}>{report.itemName}</Text>
                    <Text style={styles.reportMeta}>
                      {selectedSection === "found" ? (report as FoundItem).locationFound : (report as LostItem).locationLost}
                    </Text>
                    <Text style={styles.reportMeta}>
                      {selectedSection === "found" ? (report as FoundItem).dateFound : (report as LostItem).dateLost}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.emptyStateText}>{getSignedInEmptyText(selectedSection)}</Text>
              )}
              {user ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void signOut().catch((error) => setReportsError(error instanceof Error ? error.message : "Could not sign out."))}
                  style={styles.signOutButton}
                >
                  <Text style={styles.signOutText}>Sign out</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.emptyStateTitle}>Sign in required</Text>
              <Text style={styles.emptyStateText}>
                Sign in to view {getSectionLabel(selectedSection).toLowerCase()}.
              </Text>
            </>
          )}
        </View>

        {__DEV__ ? (
          <View style={styles.previewControl}>
            <View style={styles.previewTextContainer}>
              <Text style={styles.previewTitle}>Signed-in UI preview</Text>
              <Text style={styles.previewDescription}>Development only. This does not sign in.</Text>
            </View>
            <Switch
              accessibilityLabel="Preview signed-in profile"
              onValueChange={setShowSignedInPreview}
              thumbColor={showSignedInPreview ? colors.logoMain : "#f4f3f4"}
              trackColor={{ false: "#c9c9c9", true: "#9bc9c6" }}
              value={showSignedInPreview}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileDetails({ isSignedIn, isPreview, nusnetId }: { isSignedIn: boolean; isPreview: boolean; nusnetId: string }) {
  return (
    <View style={styles.profileDetails}>
      <View style={styles.identityRow}>
        <Image
          source={require("../../../assets/images/person.png")}
          style={[styles.profileIcon, !isSignedIn && styles.profileIconDisabled]}
          tintColor={isSignedIn ? colors.textPrimary : colors.textMuted}
          accessibilityLabel="Account"
        />
        {isSignedIn ? (
          <Text style={styles.nusnetId}>{nusnetId}</Text>
        ) : (
          <View style={styles.nusnetIdPlaceholder} />
        )}
        {!isSignedIn ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/login")}
            style={({ pressed }) => [styles.signInInline, pressed && styles.buttonPressed]}
          >
            <Text style={styles.signInInlineText}>Sign in</Text>
            <Image
              source={require("../../../assets/images/right-arrow.png")}
              style={styles.signInArrow}
              tintColor={colors.logoMain}
              accessibilityLabel="Continue to sign in"
            />
          </Pressable>
        ) : null}
      </View>

      {isSignedIn ? (
        <View style={styles.contactSection}>
          <View style={styles.contactRows}>
            <ContactRow
              icon={require("../../../assets/images/call.png")}
              label="Phone number"
              value={isPreview ? previewPhoneNumber : ""}
            />
            <ContactRow
              icon={require("../../../assets/images/telegram.png")}
              label="Telegram username"
              value={isPreview ? previewTelegramUsername : ""}
            />
          </View>
          <Image
            source={require("../../../assets/images/create-outline.png")}
            style={styles.editIcon}
            tintColor={colors.logoAccent}
            accessibilityLabel="Edit contact details"
          />
        </View>
      ) : null}
    </View>
  );
}

function ContactRow({ icon, label, value }: { icon: number; label: string; value: string }) {
  return (
    <View style={styles.contactRow}>
      <Image source={icon} style={styles.contactIcon} tintColor={colors.textPrimary} accessibilityLabel={label} />
      <Text numberOfLines={1} style={styles.contactText}>{value}</Text>
    </View>
  );
}

function ProfileTab({
  label,
  selected,
  selectedColor,
  onPress,
}: {
  label: string;
  selected: boolean;
  selectedColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tabButton,
        selected && { backgroundColor: selectedColor },
        pressed && styles.tabPressed,
      ]}
    >
      <Text style={[styles.tabText, selected && styles.selectedTabText]}>{label}</Text>
    </Pressable>
  );
}

function getSectionLabel(section: ProfileSection): string {
  if (section === "found") return "Found reports";
  if (section === "lost") return "Lost reports";
  return "Match alerts";
}

function getSignedInEmptyText(section: ProfileSection): string {
  if (section === "found") return "No found reports yet.";
  if (section === "lost") return "No lost reports yet.";
  return "No match alerts enabled yet.";
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    height: 50,
    justifyContent: "center",
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: "800",
  },
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  profileDetails: {
    marginBottom: spacing.md,
  },
  identityRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 52,
  },
  profileIcon: {
    height: 48,
    width: 48,
  },
  profileIconDisabled: {
    opacity: 0.4,
  },
  nusnetIdPlaceholder: {
    backgroundColor: "#d4d4d4",
    borderRadius: 8,
    height: 18,
    width: 112,
  },
  nusnetId: {
    color: colors.logoMain,
    fontSize: 21,
    fontWeight: "800",
  },
  signInInline: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
    marginLeft: "auto",
    paddingVertical: spacing.sm,
  },
  signInInlineText: {
    color: colors.logoMain,
    fontSize: 15,
    fontWeight: "700",
  },
  signInArrow: {
    height: 18,
    width: 18,
  },
  contactSection: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: 2,
  },
  contactRows: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  contactRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 26,
    minWidth: 0,
  },
  contactIcon: {
    height: 18,
    width: 18,
  },
  contactText: {
    color: colors.textPrimary,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
  },
  editIcon: {
    height: 24,
    marginLeft: spacing.sm,
    width: 24,
  },
  sectionTabs: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 2,
    padding: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  tabButton: {
    alignItems: "center",
    borderRadius: 14,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 2,
    paddingVertical: spacing.xs,
  },
  tabPressed: {
    opacity: 0.85,
  },
  tabText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  selectedTabText: {
    color: "#ffffff",
  },
  sectionContent: {
    alignItems: "stretch",
    justifyContent: "center",
    minHeight: 260,
    paddingHorizontal: spacing.md,
  },
  emptyStateTitle: {
    color: colors.logoMain,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: spacing.xs,
    textAlign: "center",
  },
  emptyStateText: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  reportCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  reportName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  reportMeta: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: spacing.xs,
  },
  signOutButton: {
    alignSelf: "center",
    borderColor: colors.logoMain,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  signOutText: {
    color: colors.logoMain,
    fontSize: 14,
    fontWeight: "700",
  },
  previewControl: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: spacing.md,
  },
  previewTextContainer: {
    flex: 1,
    paddingRight: spacing.md,
  },
  previewTitle: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
  previewDescription: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});
