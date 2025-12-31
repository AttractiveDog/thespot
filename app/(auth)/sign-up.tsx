import { ThemedText } from '@/components/themed-text';
import { ModernButton } from '@/components/ui/modern-button';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, SafeAreaView, StyleSheet, TextInput, View } from 'react-native';

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (password !== confirm) {
      newErrors.confirm = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      await signUp(email.trim(), password);
      router.replace('/(auth)/profile-setup');
    } catch (e: any) {
      Alert.alert('Sign up failed', e?.message || 'Please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <ThemedText type="title" style={styles.title}>
            Create Account
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Join us and start your journey today
          </ThemedText>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <ThemedText style={styles.inputLabel}>Email</ThemedText>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: errors.email ? colors.notification : colors.border, backgroundColor: colors.card }]}
              placeholder="Enter your email"
              placeholderTextColor={colors.icon}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
              }}
            />
            {errors.email && <ThemedText style={[styles.errorText, { color: colors.notification }]}>{errors.email}</ThemedText>}
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.inputLabel}>Password</ThemedText>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: errors.password ? colors.notification : colors.border, backgroundColor: colors.card }]}
              placeholder="Create a password"
              placeholderTextColor={colors.icon}
              secureTextEntry
              autoComplete="password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors(prev => ({ ...prev, password: '' }));
              }}
            />
            {errors.password && <ThemedText style={[styles.errorText, { color: colors.notification }]}>{errors.password}</ThemedText>}
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.inputLabel}>Confirm Password</ThemedText>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: errors.confirm ? colors.notification : colors.border, backgroundColor: colors.card }]}
              placeholder="Confirm your password"
              placeholderTextColor={colors.icon}
              secureTextEntry
              autoComplete="password"
              value={confirm}
              onChangeText={(text) => {
                setConfirm(text);
                if (errors.confirm) setErrors(prev => ({ ...prev, confirm: '' }));
              }}
            />
            {errors.confirm && <ThemedText style={[styles.errorText, { color: colors.notification }]}>{errors.confirm}</ThemedText>}
          </View>

          <ModernButton
            title="Create Account"
            onPress={onSubmit}
            loading={loading}
            variant="primary"
            size="large"
            style={styles.signUpButton}
          />
        </View>

        <View style={styles.footer}>
          <ThemedText style={styles.footerText}>
            Already have an account?{' '}
          </ThemedText>
          <Link href="/(auth)/sign-in" asChild>
            <ModernButton
              title="Sign in"
              variant="outline"
              size="medium"
            />
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 52,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  signUpButton: {
    marginTop: 8,
  },
  footer: {
    alignItems: 'center',
    gap: 16,
  },
  footerText: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
  },
});


