import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { AuthGate, authClient, getAccessToken } from './auth';

type Message = { role: 'user' | 'assistant'; content: string };
const prompts = [
  { icon: 'compass' as const, title: 'Explore an idea', subtitle: 'Think something through together', prompt: 'Help me explore an idea' },
  { icon: 'edit-3' as const, title: 'Make a plan', subtitle: 'Turn a goal into a clear path', prompt: 'Help me plan a project' },
  { icon: 'zap' as const, title: 'Get things done', subtitle: 'Find a fresh way forward', prompt: 'Help me get organized' },
];
// On native, configure the address of your development machine; never put secrets here.
const API_URL = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web' ? '' : 'http://localhost:3001');
export default function App() {
  return <AuthGate>{signedIn => <Chat key={signedIn ? 'signed-in' : 'preview'} signedIn={signedIn} />}</AuthGate>;
}
function Chat({ signedIn }: { signedIn: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestReply = async (next: Message[]) => {
    setLoading(true); setError('');
    try {
      const token = signedIn ? await getAccessToken() : null;
      if (signedIn && !token) throw new Error('Session expired');
      const response = await fetch(`${API_URL}/api/chat`, { method:'POST', headers:{'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {})}, body:JSON.stringify({messages: next}) });
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json();
      if (typeof data.message !== 'string' || !data.message.trim()) throw new Error('Invalid response');
      setMessages([...next, { role:'assistant', content:data.message }]);
    } catch { setError('Zeal could not complete the request. Check the API and model configuration, then retry.'); }
    finally { setLoading(false); }
  };
  const send = async (value = input) => {
    const text = value.trim(); if (!text || loading || error) return;
    const next: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(next); setInput('');
    await requestReply(next);
  };
  return <SafeAreaView style={styles.safe}><StatusBar style="dark"/><KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.header}><View style={styles.brand}><View style={styles.logo}><MaterialCommunityIcons name="asterisk" size={23} color="#fff" /></View><Text style={styles.brandText}>zeal<Text style={styles.brandDot}>.</Text></Text></View><View style={styles.headerRight}>{signedIn && <Pressable accessibilityLabel="Sign out" onPress={() => { void authClient?.auth.signOut({scope:'local'}); }} style={styles.newChat}><Feather name="log-out" size={18} color="#34382e"/></Pressable>}<View style={styles.preview}><View style={styles.dot}/><Text style={styles.previewText}>EARLY PREVIEW</Text></View><Pressable accessibilityLabel="Start a new conversation" onPress={() => { if (!loading) { setMessages([]); setError(''); setInput(''); } }} style={styles.newChat}><Feather name="edit" size={18} color="#34382e"/></Pressable></View></View>
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {messages.length === 0 ? <View style={styles.welcome}><View style={styles.eyebrow}><View style={styles.sparkle}><Feather name="star" size={13} color="#68754b"/></View><Text style={styles.eyebrowText}>A LITTLE HELP GOES A LONG WAY</Text></View><Text style={styles.heading}>Hello, I'm Zeal<Text style={styles.headingDot}>.</Text></Text><Text style={styles.subheading}>Your space to think bigger, get unstuck, and make things happen.</Text><View style={styles.divider}/><Text style={styles.sectionTitle}>What can we do together?</Text><Text style={styles.sectionSubtitle}>Start with a thought, a question, or a little inspiration.</Text><View style={styles.cards}>{prompts.map(p => <Pressable key={p.title} onPress={() => setInput(p.prompt)} style={({pressed}) => [styles.card, pressed && {opacity:.7}]}><View style={styles.cardIcon}><Feather name={p.icon} size={20} color="#5b6945"/></View><View style={styles.cardCopy}><Text style={styles.cardTitle}>{p.title}</Text><Text style={styles.cardSubtitle}>{p.subtitle}</Text></View><Feather name="arrow-up-right" size={18} color="#a4aa98"/></Pressable>)}</View><View style={styles.note}><Feather name="info" size={15} color="#81897a"/><Text style={styles.noteText}>Preview: responses may be mocked or sent to a configured cloud AI provider. Avoid sharing sensitive information.</Text></View></View> : <View style={styles.conversation}>{messages.map((m,i) => <View key={i} style={[styles.message, m.role === 'user' ? styles.userMessage : styles.agentMessage]}><Text style={styles.messageLabel}>{m.role === 'user' ? 'YOU' : 'ZEAL'}</Text><Text style={styles.messageText}>{m.content}</Text></View>)}{loading && <View style={styles.thinking}><ActivityIndicator size="small" color="#64734c"/><Text style={styles.noteText}> Zeal is thinking...</Text></View>}{!!error && <View><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={() => { if (!loading) void requestReply(messages); }} style={styles.retry}><Text style={styles.retryText}>Retry message</Text></Pressable></View>}</View>}
    </ScrollView>
    <View style={styles.composerWrap}><View style={styles.composer}><TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Ask Zeal anything..." placeholderTextColor="#a4aa9e" multiline maxLength={4000} accessibilityLabel="Message Zeal"/><Pressable accessibilityLabel="Send message" onPress={() => send()} disabled={loading || !!error || !input.trim()} style={[styles.send, (loading || !!error || !input.trim()) && styles.sendDisabled]}><Feather name="arrow-up" size={21} color="#fff"/></Pressable></View><Text style={styles.footer}>MADE FOR YOUR MOMENTUM <Text style={{color:'#9da994'}}>✳</Text></Text></View>
  </KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({
 safe:{flex:1,backgroundColor:'#f9faf6'},root:{flex:1,backgroundColor:'#f9faf6'},header:{height:76,borderBottomWidth:1,borderColor:'#e8ebe2',paddingHorizontal:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{flexDirection:'row',alignItems:'center',gap:9},logo:{width:31,height:31,borderRadius:10,backgroundColor:'#536443',alignItems:'center',justifyContent:'center'},brandText:{fontSize:24,fontWeight:'800',letterSpacing:-1.2,color:'#252d23'},brandDot:{color:'#95aa74'},headerRight:{flexDirection:'row',alignItems:'center',gap:14},preview:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#eef1e8',borderRadius:30,paddingHorizontal:10,paddingVertical:7},dot:{width:6,height:6,borderRadius:3,backgroundColor:'#90a879'},previewText:{fontSize:9,fontWeight:'700',letterSpacing:1,color:'#66745a'},newChat:{padding:7},scroll:{flexGrow:1,width:'100%',maxWidth:680,alignSelf:'center',paddingHorizontal:24},welcome:{paddingTop:70,paddingBottom:35},eyebrow:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:22},sparkle:{width:25,height:25,borderRadius:9,backgroundColor:'#e9eee2',alignItems:'center',justifyContent:'center'},eyebrowText:{fontSize:10,fontWeight:'700',letterSpacing:1.5,color:'#839078'},heading:{fontSize:43,lineHeight:52,letterSpacing:-2,fontWeight:'700',color:'#263025'},headingDot:{color:'#91a979'},subheading:{fontSize:17,lineHeight:27,color:'#798274',marginTop:12,maxWidth:400},divider:{height:1,backgroundColor:'#e5e9df',marginTop:42,marginBottom:32},sectionTitle:{fontSize:17,fontWeight:'700',color:'#30392d'},sectionSubtitle:{fontSize:13,color:'#939b8d',marginTop:7,marginBottom:20},cards:{gap:10},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e8ebe3',borderRadius:15,padding:16,flexDirection:'row',alignItems:'center',gap:14},cardIcon:{width:42,height:42,borderRadius:12,backgroundColor:'#f0f3ec',alignItems:'center',justifyContent:'center'},cardCopy:{flex:1},cardTitle:{fontSize:14,fontWeight:'700',color:'#34402f'},cardSubtitle:{fontSize:12,color:'#9aa296',marginTop:4},note:{flexDirection:'row',gap:8,alignItems:'flex-start',marginTop:25},noteText:{color:'#929b8d',fontSize:12,lineHeight:19,flex:1},conversation:{paddingTop:30,paddingBottom:30,gap:14},message:{borderRadius:16,padding:18},userMessage:{backgroundColor:'#edf1e8',marginLeft:35},agentMessage:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e7ebe2',marginRight:20},messageLabel:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:'#829174',marginBottom:9},messageText:{fontSize:15,lineHeight:23,color:'#394336'},thinking:{flexDirection:'row',alignItems:'center',padding:12},error:{color:'#a04e43',fontSize:13,lineHeight:20},retry:{alignSelf:'flex-start',paddingVertical:10},retryText:{color:'#536443',fontSize:13,fontWeight:'700'},composerWrap:{width:'100%',maxWidth:680,alignSelf:'center',paddingHorizontal:24,paddingTop:12,paddingBottom:18,backgroundColor:'#f9faf6'},composer:{borderWidth:1,borderColor:'#e2e7dd',borderRadius:18,backgroundColor:'#fff',padding:8,paddingLeft:17,flexDirection:'row',alignItems:'flex-end',minHeight:60},input:{flex:1,fontSize:15,color:'#30392d',maxHeight:120,paddingVertical:12},send:{width:43,height:43,borderRadius:12,backgroundColor:'#536443',alignItems:'center',justifyContent:'center'},sendDisabled:{backgroundColor:'#c5cebe'},footer:{textAlign:'center',fontSize:9,letterSpacing:1.5,fontWeight:'700',color:'#adb5a7',marginTop:14}
});
