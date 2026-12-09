import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, globalStyles, spacing } from "../../styles/globalStyles";

type ProfileSection = "found" | "lost" | "alerts";

const previewNusnetId = "E1234567";

export default function ProfileScreen() {
  const [selectedSection, setSelectedSection] = useState<ProfileSection>("found");
  const [showSignedInPreview, setShowSignedInPreview] = useState(false);
  const isSignedIn = __DEV__ && showSignedInPreview;

  return (
    <SafeAreaView edges={["top"]} style={globalStyles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isSignedIn ? (
          <ProfileDetails />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/login")}
            style={({ pressed }) => [styles.signInButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.signInButtonText}>Sign in</Text>
          </Pressable>
        )}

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
            <Text style={styles.emptyStateText}>{getSignedInEmptyText(selectedSection)}</Text>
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

function ProfileDetails() {
  return (
    <View style={styles.profileDetails}>
      <View style={styles.identityRow}>
        <Image
          source={require("../../../assets/images/person.png")}
          style={styles.profileIcon}
          tintColor={colors.textPrimary}
          accessibilityLabel="Account"
        />
        <Text style={styles.nusnetId}>{previewNusnetId}</Text>
      </View>

      <View style={styles.contactSection}>
        <View style={styles.contactRows}>
          <ContactRow icon={require("../../../assets/images/call.png")} label="Phone number" />
          <ContactRow icon={require("../../../assets/images/telegram.png")} label="Telegram username" />
        </View>
        <Image
          source={require("../../../assets/images/create-outline.png")}
          style={styles.editIcon}
          tintColor={colors.logoAccent}
          accessibilityLabel="Edit contact details"
        />
      </View>
    </View>
  );
}

function ContactRow({ icon, label }: { icon: number; label: string }) {
  return (
    <View style={styles.contactRow}>
      <Image source={icon} style={styles.contactIcon} tintColor={colors.textPrimary} accessibilityLabel={label} />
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
    paddingBottom: spacing.xxxl,
  },
  signInButton: {
    alignSelf: "flex-start",
    alignItems: "center",
    backgroundColor: colors.logoMain,
    borderRadius: 14,
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
  signInButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  profileDetails: {
    marginBottom: spacing.xl,
  },
  identityRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.lg,
    minHeight: 68,
  },
  profileIcon: {
    height: 58,
    width: 58,
  },
  nusnetId: {
    color: colors.logoMain,
    fontSize: 24,
    fontWeight: "800",
  },
  contactSection: {
    alignItems: "center",
    flexDirection: "row",
    marginLeft: 76,
    marginTop: spacing.md,
  },
  contactRows: {
    flex: 1,
    gap: spacing.sm,
  },
  contactRow: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 28,
  },
  contactIcon: {
    height: 22,
    width: 22,
  },
  editIcon: {
    height: 26,
    marginLeft: spacing.md,
    width: 26,
  },
  sectionTabs: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 4,
    padding: 5,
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
    minHeight: 48,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  tabPressed: {
    opacity: 0.85,
  },
  tabText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  selectedTabText: {
    color: "#ffffff",
  },
  sectionContent: {
    alignItems: "center",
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
