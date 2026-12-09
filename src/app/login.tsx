import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, spacing } from "../styles/globalStyles";
import { supabase } from "@/supabase/client";
import { isNusStudentEmail, safeAuthReturnTo } from "@/utils/authNavigation";

type LoginStep = "email" | "code";

export default function LoginScreen() {
  const [step, setStep] = useState<LoginStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  async function showCodeEntry() {
    if (isSubmitting) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!isNusStudentEmail(normalizedEmail)) {
      setError("Enter a valid @u.nus.edu email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { shouldCreateUser: true },
      });
      if (authError) throw authError;
      setEmail(normalizedEmail);
      setStep("code");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Could not send your sign-in code.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function verifyCode() {
    if (isSubmitting) return;
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the six-digit code from your email.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });
      if (authError) throw authError;
      router.replace(safeAuthReturnTo(returnTo) as Href);
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "That code could not be verified.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            onPress={() => (step === "code" ? setStep("email") : router.back())}
            style={styles.backButton}
          >
            <Image
              source={require("../../assets/images/right-arrow.png")}
              style={styles.backArrow}
              tintColor={colors.logoMain}
              accessibilityLabel="Back"
            />
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>

          <View style={styles.content}>
            <Text style={styles.title}>{step === "email" ? "Sign in" : "Enter your code"}</Text>
            <Text style={styles.subtitle}>
              {step === "email"
                ? "Sign in to NUSFoundIt with your NUS email address."
                : `Enter the six-digit code for ${email}.`}
            </Text>

            {step === "email" ? (
              <>
                <Text style={styles.emailNote}>Use your @u.nus.edu email address.</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setEmail(value);
                    setError("");
                  }}
                  placeholder="name@u.nus.edu"
                  placeholderTextColor={colors.placeholder}
                  returnKeyType="done"
                  style={[styles.input, error ? styles.inputError : null]}
                  value={email}
                />
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={() => void showCodeEntry()}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.primaryButtonText}>{isSubmitting ? "Sending..." : "Continue"}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>Six-digit code</Text>
                <TextInput
                  autoComplete="one-time-code"
                  keyboardType="number-pad"
                  maxLength={6}
                  onChangeText={(value) => {
                    setCode(value.replace(/\D/g, ""));
                    setError("");
                  }}
                  placeholder="000000"
                  placeholderTextColor={colors.placeholder}
                  style={styles.codeInput}
                  value={code}
                />
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={() => void verifyCode()}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
                >
                  <Text style={styles.primaryButtonText}>{isSubmitting ? "Verifying..." : "Verify code"}</Text>
                </Pressable>
                <Pressable onPress={() => setStep("email")} style={styles.secondaryButton}>
                  <Text style={styles.secondaryButtonText}>Use a different email</Text>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.logoCream,
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.xl,
  },
  backButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  backArrow: {
    height: 18,
    transform: [{ rotate: "180deg" }],
    width: 18,
  },
  backButtonText: {
    color: colors.logoMain,
    fontSize: 16,
    fontWeight: "700",
  },
  content: {
    alignSelf: "center",
    flex: 1,
    justifyContent: "center",
    maxWidth: 480,
    paddingBottom: spacing.xxxl,
    width: "100%",
  },
  title: {
    color: colors.logoMain,
    fontSize: 32,
    fontWeight: "900",
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  subtitle: {
    color: colors.textPrimary,
    fontSize: 16,
    lineHeight: 23,
    marginBottom: spacing.xxl,
    textAlign: "center",
  },
  fieldLabel: {
    color: colors.logoMain,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  emailNote: {
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.textInput,
    fontSize: 16,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  inputError: {
    borderColor: colors.error,
    marginBottom: spacing.sm,
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
    marginBottom: spacing.md,
  },
  primaryButton: {
    alignSelf: "center",
    alignItems: "center",
    backgroundColor: colors.logoMain,
    borderRadius: 16,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 17,
    fontWeight: "800",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  previewNotice: {
    backgroundColor: "#fff1d6",
    borderColor: colors.logoAccent,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: spacing.lg,
    padding: spacing.md,
  },
  previewNoticeText: {
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  codeInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.textInput,
    fontSize: 24,
    letterSpacing: 10,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    textAlign: "center",
  },
  disabledButton: {
    opacity: 0.55,
  },
  secondaryButton: {
    alignItems: "center",
    marginTop: spacing.lg,
    padding: spacing.sm,
  },
  secondaryButtonText: {
    color: colors.logoSecondary,
    fontSize: 15,
    fontWeight: "700",
  },
});
