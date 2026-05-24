Create a secure user data handling plan for AutoDesign Studio.

Goals:
- Clearly define what user data is collected
- Avoid storing unnecessary sensitive data
- Prepare the app for real authentication, saved projects, and billing later

Required sections:

1. User Data Collected
- Email address
- Display name if added later
- Saved project names
- Flyer content entered by users
- Generated design metadata
- Uploaded logos/images if enabled
- Brand kit settings
- Export history if needed

2. Data NOT to collect
- Passwords directly
- Payment card details directly
- Unnecessary personal information
- OpenAI API keys from users
- Sensitive private documents unless needed

3. Authentication
- Replace demo login with real auth later
- Recommended options:
  - Supabase Auth
  - Firebase Auth
  - Clerk
  - Auth.js
- Passwords must be handled only by the auth provider

4. Storage
- Store saved projects in a database
- Store uploaded/generated images in secure object storage
- Use per-user ownership rules
- Users should only access their own projects

5. Privacy and Consent
- Add a privacy notice
- Explain that prompts and uploaded images may be sent to AI services for generation
- Add consent before generation if needed

6. Security Rules
- Never expose OPENAI_API_KEY to frontend
- Keep API calls server-side
- Use environment variables only
- Add rate limits per user
- Add file upload limits
- Validate uploaded files
- Sanitize user input
- Protect API routes

7. Retention
- Allow users to delete projects
- Allow users to delete uploaded images
- Decide how long generated assets are stored

8. Future Compliance
- Prepare for POPIA/GDPR-style privacy requirements
- Add Terms of Use and Privacy Policy pages
- Add data deletion request option

Goal:
Make AutoDesign Studio ready for real users while keeping user data handling safe, minimal, and professional.