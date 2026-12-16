CLOUDVAULT - CLOUD STORAGE WEB APP

FILES
- index.html: page structure
- style.css: responsive user interface
- script.js: Firebase authentication, upload, listing, download and delete
- firebase-rules.txt: Cloud Storage and Firestore security rules

SETUP
1. Create a Firebase project at https://console.firebase.google.com/
2. Add a Web App and copy its Firebase configuration.
3. In script.js, replace all placeholder values in firebaseConfig.
4. In Firebase Console > Authentication > Sign-in method, enable Anonymous.
5. In Firebase Console > Firestore Database, create a database.
6. In Firestore > Rules, paste ONLY the Firestore rules section from firebase-rules.txt and publish.
7. In Storage, get started/create the bucket. In Storage > Rules, paste ONLY the Cloud Storage rules section and publish.
8. Serve this folder from a local web server (VS Code Live Server is suitable). Do not open index.html directly with file://.
9. Test upload, refresh the page, download and delete.

IMPORTANT
- This starter app creates anonymous accounts. It is suitable for a learning/demo project, not a production multi-user product.
- The browser Firebase config is not a server secret. Security comes from Firebase Authentication and Security Rules.
- Set a budget alert and review Firebase billing/plan requirements before using real data.
- The 20 MB limit is enforced in both the interface and Storage rules.
-
