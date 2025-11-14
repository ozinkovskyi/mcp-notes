# Security & Privacy Guide

## 🔒 Data Privacy Comparison

### Local Ollama (Recommended for Sensitive Data)
- ✅ **100% Private**: Notes never leave your computer
- ✅ **No Data Sharing**: All processing happens locally
- ✅ **No Internet Required**: Works offline
- ✅ **Best for**: Personal notes, sensitive information, private thoughts

### OpenAI API (ChatGPT/GPT-4)
- ⚠️ **Data Sent to Cloud**: Note content is transmitted to OpenAI servers
- ⚠️ **Third-Party Access**: OpenAI can see your note content
- ⚠️ **Training Data**: May be used for model training (unless you opt out)
- ✅ **Better Performance**: More powerful models, faster responses
- ✅ **Best for**: Non-sensitive content, when you need better analysis

## 🛡️ Security Best Practices

### If Using OpenAI API:

1. **Opt Out of Training Data**:
   - Go to: https://platform.openai.com/settings/data-controls
   - Enable "Data Controls" → Turn off "Improve the model"
   - This prevents your data from being used for training

2. **Use API Keys Securely**:
   - Never commit `.env` file to git
   - Use environment variables
   - Rotate keys regularly

3. **Limit Data Sent**:
   - The current implementation limits to 20 notes max
   - Content is truncated to 3000 characters per note
   - Only sends notes when you explicitly query

4. **Consider Data Sensitivity**:
   - Don't use OpenAI for highly sensitive notes (passwords, financial info, etc.)
   - Use Ollama for sensitive content
   - Use OpenAI for general analysis

## 🔐 Current Implementation Security

### What Gets Sent:
- **Ollama**: Nothing (all local)
- **OpenAI**: 
  - Note titles and content (up to 20 notes, 3000 chars each)
  - Your question/prompt
  - Sent over HTTPS encrypted connection

### What Doesn't Get Sent:
- Your API keys (stored locally in `.env`)
- Full note database (only selected notes)
- System files or other data

## 📋 Recommendations

### For Maximum Privacy:
```bash
# Use Ollama (current setup)
LLM_PROVIDER=ollama
OLLAMA_MODEL=phi3:mini  # or llama3.2, mistral, etc.
```

### For Better Analysis (with Privacy Trade-off):
```bash
# Use OpenAI with data controls enabled
LLM_PROVIDER=openai
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini  # or gpt-4o, gpt-4-turbo
```

## 🚨 Important Notes

1. **macOS Notes Access**: Your notes are read locally from SQLite database
   - Requires Full Disk Access permission
   - Data stays on your machine until sent to LLM

2. **API Data Retention**: 
   - OpenAI: Data retained for 30 days for abuse monitoring
   - You can request deletion via support

3. **HTTPS Encryption**: All API calls use HTTPS (encrypted in transit)

4. **No Data Storage**: This app doesn't store your notes anywhere except locally

## ✅ Security Checklist

- [ ] If using OpenAI: Enable data controls opt-out
- [ ] Keep `.env` file secure (never commit to git)
- [ ] Use strong API keys
- [ ] Review what notes you're querying (avoid sensitive data)
- [ ] Consider using Ollama for sensitive content
- [ ] Regularly update dependencies for security patches

