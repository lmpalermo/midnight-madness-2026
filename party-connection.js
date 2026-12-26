// Uses the Firebase Hosting auto-configuration for this project only.
export async function connect() {
 const res=await fetch('/__/firebase/init.json',{cache:'no-store'});
 if(!res.ok)throw Error('Firebase Hosting configuration is unavailable.');
 const config=await res.json();if(config.projectId!=='midnight-madness-2026')throw Error('Unexpected Firebase project.');
 if(!config.databaseURL)throw Error('Realtime Database is not configured. Create it in the Midnight Madness Firebase project first.');
 const [A,B,C]=await Promise.all([
 import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
 import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
 import('https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js')]);
 const app=A.initializeApp(config),auth=B.getAuth(app),db=C.getDatabase(app);
 return {db,auth,...C,async login(){await auth.authStateReady();return auth.currentUser|| (await B.signInAnonymously(auth)).user;}};
}
