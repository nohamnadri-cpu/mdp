# Le Mot du Jour

Application mobile iOS et Android qui aide une famille à se protéger des arnaques téléphoniques grâce à une phrase de sécurité quotidienne partagée dans un cercle de confiance.

## Ce que contient cette V1

- connexion sans mot de passe par code à 6 chiffres reçu par e-mail ;
- création d'un cercle ou ajout par code d'invitation temporaire ;
- 2 à 4 membres par cercle, avec les rôles « proche aidant » et « personne protégée » ;
- même phrase quotidienne pour tous les membres du cercle ;
- phrase composée de deux mots simples et d’un nombre à deux chiffres ;
- interface accessible avec gros textes et consignes simples ;
- mode « appel suspect » avec les réflexes immédiats ;
- notifications push quotidiennes à l'heure locale de chaque utilisateur ;
- choix de l’heure de notification entre 8 h, 9 h et 10 h ;
- gestion des membres, sortie ou suppression d’un cercle ;
- suppression définitive du compte depuis l’application ;
- politiques Supabase RLS qui isolent strictement les données de chaque cercle ;
- mode démo automatique tant que Supabase n'est pas configuré.

La notification n'affiche jamais la phrase sur l'écran verrouillé. Elle indique uniquement qu'un nouveau mot est prêt.

## Stack

- Expo SDK 57 et React Native ;
- TypeScript strict ;
- Supabase Auth, Postgres, RLS et Edge Functions ;
- Expo Push Service ;
- EAS Build pour les versions App Store et Google Play.

## Démarrage rapide

Prérequis : Node.js 20 ou plus récent et un téléphone iOS ou Android.

```bash
npm install
npm start
```

Sans fichier `.env`, l'application démarre volontairement en mode démo. Les notifications push nécessitent un [development build Expo](https://docs.expo.dev/develop/development-builds/create-a-build/) sur un téléphone physique ; elles ne fonctionnent pas dans Expo Go.

## Connexion à Supabase

1. Créer un projet Supabase dédié à l'application.
2. Copier `.env.example` vers `.env` et renseigner l'URL, la clé publique et l'identifiant du projet Expo.
3. Configurer le modèle d'e-mail Supabase « Magic Link » afin qu'il affiche `{{ .Token }}` : l'app attend un code OTP à 6 chiffres.
4. Lier le dépôt au projet Supabase.
5. Appliquer la migration et déployer la fonction.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase functions deploy daily-password
npx supabase functions deploy delete-account
```

6. Créer deux secrets de fonction :

```bash
npx supabase secrets set CRON_SECRET=YOUR_LONG_RANDOM_SECRET
npx supabase secrets set EXPO_ACCESS_TOKEN=YOUR_EXPO_ACCESS_TOKEN
```

`EXPO_ACCESS_TOKEN` est facultatif pendant les premiers essais, mais recommandé avec l'option Expo « Enhanced Security for Push Notifications » activée.

7. Adapter puis exécuter `supabase/cron.example.sql`. Le job se déclenche chaque heure et n'envoie une notification qu'aux profils dont l'heure locale correspond à leur préférence.

## Développement local Supabase

Les commandes du CLI sont vérifiables avec `npx supabase --help`.

```bash
npx supabase start
npx supabase db reset
```

Pour tester l'application sur le backend local, renseigner dans `.env` l'URL et la clé publique affichées par `npx supabase status`.

## Vérifications

```bash
npm run typecheck
npm run doctor
```

Avant toute mise en production, exécuter également les advisors Supabase et corriger toutes les alertes de sécurité ou de performance.

## Sécurité produit

Le Mot du Jour est un signal familial, pas un mécanisme d'authentification bancaire. Les règles affichées dans l'app sont volontairement strictes :

- ne jamais donner la phrase à un appelant ;
- raccrocher si l'appelant ne la connaît pas exactement ;
- rappeler le proche via un numéro déjà enregistré ;
- rappeler une banque uniquement via son numéro officiel ;
- ne jamais communiquer un code bancaire, une carte ou un accès à distance.

Les phrases sont stockées en clair dans la base parce qu'elles doivent être lisibles par les membres autorisés. Leur confidentialité repose donc sur Supabase Auth, les politiques RLS, la protection des sessions et le secret du cercle. Les clés `service_role` ou `secret` ne doivent jamais être placées dans l'application mobile.

## Données utilisées

- adresse e-mail de connexion ;
- prénom ou nom d'affichage ;
- appartenance et rôle dans un cercle ;
- phrase quotidienne du cercle ;
- préférence d'heure et fuseau horaire ;
- jeton technique de notification push.

Aucun numéro de carte, mot de passe bancaire, contact téléphonique ou contenu d'appel n'est demandé.

## Étapes avant publication

- créer les icônes, le splash screen et les captures App Store ;
- finaliser les mentions légales, CGU et politique de confidentialité ;
- prévoir l’export des données ;
- tester avec au moins cinq familles, dont des utilisateurs de plus de 65 ans ;
- activer les reçus Expo Push et la suppression automatique des jetons invalides ;
- réaliser les tests iPhone/Android, VoiceOver/TalkBack et tailles de texte système ;
- configurer les identifiants Apple/Google et les builds EAS de production.

## Structure

```text
App.tsx                         Navigation et état de session
src/components                 Composants accessibles réutilisables
src/screens                    Connexion, onboarding et application
src/lib                        Client Supabase, API et notifications
supabase/migrations            Schéma, fonctions et politiques RLS
supabase/functions             Envoi quotidien des notifications
supabase/cron.example.sql      Planification horaire sécurisée
```
