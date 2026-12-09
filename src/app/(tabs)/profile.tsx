import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, globalStyles, spacing } from "../../styles/globalStyles";

export default function ProfileScreen() {
  return (
    <SafeAreaView edges={["top"]} style={globalStyles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.accountCard}>
          <View style={styles.avatarCircle}>
            <Image
              source={require("../../../assets/images/person.png")}
              style={styles.avatar}
              tintColor={colors.logoMain}
              accessibilityLabel="Profile"
            />
          </View>
          <Text style={styles.cardTitle}>Sign in to NUSFoundIt</Text>
          <Text style={styles.cardBody}>
            Use your NUS email address to access account features, submit reports, and manage match alerts.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/login")}
            style={({ pressed }) => [styles.signInButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.signInButtonText}>Sign in</Text>
          </Pressable>
          <Text style={styles.emailNote}>Use your @u.nus.edu email address.</Text>
        </View>

        <View style={styles.featuresCard}>
          <Text style={styles.sectionTitle}>Your account</Text>
          <FeatureRow title="My reports" detail="View reports associated with your account." />
          <View style={styles.divider} />
          <FeatureRow title="Match alerts" detail="Manage your Telegram alert preferences." />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function FeatureRow({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDetail}>{detail}</Text>
      </View>
      <Image
        source={require("../../../assets/images/person-outline.png")}
        style={styles.featureIcon}
        tintColor={colors.logoSecondary}
        accessibilityLabel="Sign-in required"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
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
  accountCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: spacing.lg,
    padding: spacing.xl,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  avatarCircle: {
    alignItems: "center",
    backgroundColor: "#d9eef0",
    borderRadius: 34,
    height: 68,
    justifyContent: "center",
    marginBottom: spacing.md,
    width: 68,
  },
  avatar: {
    height: 36,
    width: 36,
  },
  cardTitle: {
    color: colors.logoMain,
    fontSize: 21,
    fontWeight: "800",
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  cardBody: {
    color: colors.textPrimary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  signInButton: {
    alignSelf: "center",
    alignItems: "center",
    backgroundColor: colors.logoMain,
    borderRadius: 16,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  signInButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
  },
  emailNote: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: spacing.md,
  },
  featuresCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sectionTitle: {
    color: colors.logoMain,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: spacing.sm,
  },
  featureRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 3,
  },
  featureDetail: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  featureIcon: {
    height: 22,
    width: 22,
  },
  divider: {
    backgroundColor: colors.border,
    height: 1,
  },
});
