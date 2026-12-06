import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

// These values are public client configuration, not service-role or database credentials.
const authMode = process.env.EXPO_PUBLIC_AUTH_MODE || 'preview';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const authClient: SupabaseClient | null = authMode === 'supabase' && url && key
  ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;

export async function getAccessToken(): Promise<string | null> {
  if (!authClient) return null;
  const { data, error } = await authClient.auth.getSession();
  if (error || !data.session) return null;
  if ((data.session.expires_at || 0) <= Date.now() / 1000 + 60) {
    const refreshed = await authClient.auth.refreshSession();
    return refreshed.error ? null : refreshed.data.session?.access_token || null;
  }
  return data.session.access_token;
}

export function AuthGate({ children }: { children: (signedIn: boolean) => React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(!!authClient);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => {
    if (!authClient) return;
    let active = true;
    const { data: listener } = authClient.auth.onAuthStateChange((_event, next) => { if (active) { setSession(next); setChecking(false); } });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  const submit = async (signup: boolean) => {
    if (!authClient || busy) return;
    setBusy(true); setMessage('');
    try {
      const result = signup ? await authClient.auth.signUp({ email: email.trim(), password }) : await authClient.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) setMessage('Could not complete sign-in. Check your details or try again later.');
      else if (signup && !result.data.session) { setPassword(''); setMessage('Check your email for a confirmation link, then sign in.'); }
      else setPassword('');
    } catch { setMessage('Could not reach the sign-in service. Please try again.'); }
    finally { setBusy(false); }
  };
  if (authMode === 'preview') return <>{children(false)}</>;
  if (authMode !== 'supabase' || !authClient) return <SafeAreaView style={styles.container}><Text style={styles.title}>Sign-in isn’t configured</Text><Text style={styles.help}>Add the public Supabase URL and publishable key to the app configuration. Never add a service key to the app.</Text></SafeAreaView>;
  if (checking) return <SafeAreaView style={styles.container}><ActivityIndicator color="#536443" /></SafeAreaView>;
  if (session) return <>{children(true)}</>;
  return <SafeAreaView style={styles.container}><View style={styles.panel}><Text style={styles.brand}>zeal.</Text><Text style={styles.title}>Welcome to Zeal</Text><Text style={styles.help}>Sign in to your account to continue.</Text><TextInput accessibilityLabel="Email" style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} /><TextInput accessibilityLabel="Password" style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} /><Pressable accessibilityRole="button" disabled={busy || !email.trim() || !password} style={styles.button} onPress={() => void submit(false)}><Text style={styles.buttonText}>{busy ? 'Please wait…' : 'Sign in'}</Text></Pressable><Pressable accessibilityRole="button" disabled={busy || !email.trim() || !password} onPress={() => void submit(true)} style={styles.secondary}><Text style={styles.link}>Create an account</Text></Pressable>{!!message && <Text accessibilityRole="alert" style={styles.help}>{message}</Text>}<Text style={styles.small}>For now, sessions stay only in memory and you’ll sign in again when the app restarts.</Text></View></SafeAreaView>;
}
const styles = StyleSheet.create({container:{flex:1,backgroundColor:'#f9faf6',justifyContent:'center',padding:24},panel:{width:'100%',maxWidth:420,alignSelf:'center'},brand:{fontSize:27,fontWeight:'800',color:'#536443',marginBottom:36},title:{fontSize:30,fontWeight:'700',color:'#263025'},help:{fontSize:14,lineHeight:22,color:'#798274',marginTop:12,marginBottom:16},input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e2e7dd',borderRadius:14,padding:15,marginBottom:12,color:'#30392d'},button:{backgroundColor:'#536443',borderRadius:14,padding:16,alignItems:'center'},buttonText:{color:'#fff',fontWeight:'700'},secondary:{alignItems:'center',padding:16},link:{color:'#536443',fontWeight:'700'},small:{fontSize:12,lineHeight:19,color:'#929b8d',marginTop:18}});
