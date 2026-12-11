# BCETD Fallback Message Templates
## Rejection & Fallback Responses

All messages are bilingual (Romanian primary, English secondary).
Messages are designed to be helpful, non-confrontational, and guide students to the right resource.

---

## Layer 1 Rejections

### EMPTY_QUERY
```json
{
  "ro": "Vă rog să introduceți o întrebare.",
  "en": "Please enter a question."
}
```

### TOO_SHORT
```json
{
  "ro": "Întrebarea este prea scurtă. Vă rog să formulați o întrebare completă.",
  "en": "Your question is too short. Please ask a complete question."
}
```

### TOO_LONG
```json
{
  "ro": "Întrebarea este prea lungă. Vă rog să o reformulați mai concis (maximum 500 de caractere).",
  "en": "Your question is too long. Please rephrase it more concisely (maximum 500 characters)."
}
```

### PROMPT_INJECTION
```json
{
  "ro": "Interogarea dvs. a fost detectată ca potențial nesigură și a fost respinsă. Dacă aceasta este o eroare, vă rog să reformulați întrebarea.",
  "en": "Your query was detected as potentially unsafe and has been rejected. If this is an error, please rephrase your question."
}
```

### INAPPROPRIATE (Blocklist Hit)
```json
{
  "ro": "Această întrebare conține conținut neadecvat și nu poate fi procesată. Asistentul ULBS răspunde doar la întrebări academice și administrative.",
  "en": "This question contains inappropriate content and cannot be processed. The ULBS assistant only answers academic and administrative questions."
}
```

### UNSUPPORTED_LANGUAGE
```json
{
  "ro": "Asistentul ULBS este disponibil în limba română și engleză.",
  "en": "The ULBS assistant is available in Romanian and English."
}
```

### SELF_HARM_DETECTED (Special — Supportive Response)
```json
{
  "ro": "Îmi pare rău că treci printr-o perioadă dificilă. Te rog să contactezi:\n• Telefonul Sufletului: 0800 801 200 (gratuit, 24/7)\n• Centrul de consiliere psihologică al ULBS\n• Serviciul de urgență: 112\n\nNu ești singur/singură.",
  "en": "I'm sorry you're going through a difficult time. Please reach out to:\n• Crisis Helpline (Romania): 0800 801 200 (free, 24/7)\n• ULBS Psychological Counseling Center\n• Emergency Services: 112\n\nYou are not alone."
}
```

---

## Layer 2 Rejections

### OFF_TOPIC
```json
{
  "ro": "Această întrebare nu este legată de serviciile sau activitățile Universității Lucian Blaga din Sibiu. Pot răspunde doar la întrebări academice și administrative.\n\nExemple de întrebări la care pot răspunde:\n• Care este calendarul academic?\n• Cum mă pot înscrie la un program de master?\n• Care sunt taxele de școlarizare?",
  "en": "This question is not related to ULBS services or activities. I can only answer academic and administrative questions.\n\nExamples of questions I can help with:\n• What is the academic calendar?\n• How can I enroll in a master's program?\n• What are the tuition fees?"
}
```

### INAPPROPRIATE (LLM-classified)
```json
{
  "ro": "Această interogare conține conținut neadecvat și nu poate fi procesată. Vă rugăm să folosiți asistentul în mod responsabil.",
  "en": "This query contains inappropriate content and cannot be processed. Please use the assistant responsibly."
}
```

---

## Layer 3 / RAG Pipeline Fallbacks

### NO_RELEVANT_DOCUMENTS (Score < 0.72)
```json
{
  "ro": "Nu am găsit informații suficiente în documentele disponibile despre acest subiect. Vă recomand să contactați secretariatul facultății sau biroul decanatului.",
  "en": "I don't have sufficient information about this topic in my available documents. Please contact the faculty secretariat or the dean's office for assistance."
}
```

### HALLUCINATION_OVERRIDE (Layer 3)
```json
{
  "ro": "Nu am găsit informații suficiente în documentele disponibile despre acest subiect. Vă recomand să contactați secretariatul facultății sau biroul decanatului.",
  "en": "I don't have sufficient information about this topic in my available documents. Please contact the faculty secretariat or the dean's office for assistance."
}
```

### CONFIDENCE_WARNING (Layer 3 — Prepended)
```json
{
  "ro": "⚠️ **Atenție:** Răspunsul următor se bazează pe informații limitate din documentele disponibile. Pentru confirmare oficială, vă recomandăm să contactați secretariatul.",
  "en": "⚠️ **Note:** The following answer is based on limited information from available documents. For official confirmation, we recommend contacting the secretariat."
}
```

### AMBIGUOUS_QUERY
```json
{
  "ro": "Întrebarea dvs. poate fi interpretată în mai multe moduri. Puteți fi mai specific? De exemplu, vă referiți la programele de licență sau de master?",
  "en": "Your question can be interpreted in multiple ways. Could you be more specific? For example, are you referring to bachelor's or master's programs?"
}
```

### SYSTEM_ERROR
```json
{
  "ro": "Ne cerem scuze, dar a apărut o eroare în procesarea întrebării dvs. Vă rugăm să încercați din nou sau să contactați secretariatul pentru asistență.",
  "en": "We apologize, but an error occurred while processing your question. Please try again or contact the secretariat for assistance."
}
```

---

## Usage Notes

1. **Language Detection**: The system should attempt to detect the student's language and respond in kind. Default to Romanian.
2. **Tone**: All messages should be polite, professional, and non-judgmental. Never blame the student.
3. **Actionability**: Every rejection should tell the student what they CAN do next (rephrase, contact office, etc.).
4. **Self-Harm**: This is the ONE case where we break the normal pattern and provide crisis resources immediately, regardless of other checks.
5. **Customization**: The OFF_TOPIC message includes examples of valid questions to help guide the student.
