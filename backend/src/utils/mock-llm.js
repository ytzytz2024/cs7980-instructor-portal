/**
 * Mock LLM Content Generator
 * Generates realistic placeholder scenario content for development/testing.
 * Replace this with actual LLM/RAG calls when the pipeline is ready.
 *
 * @author Ying Wang
 * @date 2026-02-17
 */

/**
 * Topic-specific mock data to make generated content feel realistic
 */
const TOPIC_CONTEXT = {
  'SQL Injection': {
    keywords: ['SQL', 'database', 'query', 'UNION', 'injection', 'payload'],
    flag_suffix: 'sql_inj3ct10n',
    mcq_topic: 'SQL injection vulnerability types'
  },
  'XSS': {
    keywords: ['script', 'DOM', 'cookie', 'alert', 'payload', 'sanitization'],
    flag_suffix: 'xss_att4ck',
    mcq_topic: 'Cross-Site Scripting attack vectors'
  },
  'CSRF': {
    keywords: ['token', 'cookie', 'SameSite', 'origin', 'request forgery'],
    flag_suffix: 'csrf_byp4ss',
    mcq_topic: 'CSRF protection mechanisms'
  },
  'Authentication Bypass': {
    keywords: ['password', 'token', 'session', 'JWT', 'bypass', 'brute force'],
    flag_suffix: '4uth_byp4ss',
    mcq_topic: 'Authentication bypass techniques'
  },
  'Network Security': {
    keywords: ['packet', 'firewall', 'IDS', 'sniffing', 'ARP', 'DNS'],
    flag_suffix: 'n3tw0rk_s3c',
    mcq_topic: 'Network security concepts'
  }
};

function getTopicContext(topic) {
  const key = Object.keys(TOPIC_CONTEXT).find(k =>
    topic.toLowerCase().includes(k.toLowerCase())
  );
  return TOPIC_CONTEXT[key] || {
    keywords: ['vulnerability', 'exploit', 'defense', 'attack', 'security'],
    flag_suffix: 's3cur1ty',
    mcq_topic: topic
  };
}

/**
 * Generate mock CTF scenario game_content
 * @param {Object} basicInfo
 * @returns {Object} CTF game_content
 */
function generateCTFContent(basicInfo) {
  const ctx = getTopicContext(basicInfo.topic);
  const topicUpper = basicInfo.topic.toUpperCase().replace(/\s+/g, '_');

  return {
    description: `[MOCK - LLM GENERATED] You are a security analyst tasked with testing a web application for ${basicInfo.topic} vulnerabilities. The target system is running a ${basicInfo.difficulty}-level challenge that simulates real-world ${basicInfo.topic} attack scenarios. Your goal is to exploit the vulnerability, retrieve the hidden flag, and document your findings. This challenge tests your understanding of ${basicInfo.topic} attack vectors and defensive countermeasures. Remember to approach this ethically and document each step of your methodology.`,
    background_story: `[MOCK] A security audit has flagged a critical ${basicInfo.topic} vulnerability in the company's web application. As a penetration tester, you have been given permission to demonstrate the exploit and retrieve the hidden flag.`,
    flag: `CTF{mock_${ctx.flag_suffix}_flag}`,
    flag_format: 'CTF{...}',
    flag_validation: 'exact_match',
    max_score: 100,
    environment: {
      type: 'web_application',
      description: `[MOCK] A vulnerable web application demonstrating ${basicInfo.topic}`,
      required_tools: ['Browser', 'Burp Suite', 'curl'],
      tech_stack: ['Node.js', 'Express', 'MongoDB']
    },
    hints: [
      {
        id: 1,
        level: 'minimal',
        content: `[MOCK] Think about how ${basicInfo.topic} works at a fundamental level. What user-controlled input is the application processing?`,
        suggested_cost: 5
      },
      {
        id: 2,
        level: 'minimal',
        content: `[MOCK] Try using a simple test payload first to confirm the vulnerability exists before escalating your attack.`,
        suggested_cost: 5
      },
      {
        id: 3,
        level: 'guided',
        content: `[MOCK] The vulnerability is in the search/input field. Try injecting the following test string: ${ctx.keywords[0]}' OR '1'='1`,
        suggested_cost: 10
      },
      {
        id: 4,
        level: 'guided',
        content: `[MOCK] You can use a ${ctx.keywords[1]}-based approach. Try enumerating the number of columns first.`,
        suggested_cost: 10
      },
      {
        id: 5,
        level: 'detailed',
        content: `[MOCK] Use this payload to extract the flag: ' UNION SELECT flag FROM secret_table--. The flag is stored in the 'secret_table' table under the 'flag' column.`,
        suggested_cost: 20
      }
    ],
    feedback_templates: {
      correct: '[MOCK] Excellent work! You successfully exploited the vulnerability and captured the flag. Review the educational content to understand prevention strategies.',
      invalid_format: '[MOCK] That doesn\'t look like a valid flag. Remember the format is CTF{...}',
      close: '[MOCK] You\'re on the right track! Double-check your payload and try again.',
      wrong_approach: '[MOCK] That approach won\'t work here. Think about what type of injection this scenario is testing.',
      time_warning: '[MOCK] You\'re running low on time. Consider using a hint to guide you.'
    },
    solutions: [
      {
        method: `${basicInfo.topic} Exploitation`,
        difficulty: basicInfo.difficulty === 'beginner' ? 'easy' : basicInfo.difficulty === 'intermediate' ? 'medium' : 'hard',
        steps: [
          `[MOCK] Step 1: Identify the vulnerable input field by testing with a single quote (')`,
          `[MOCK] Step 2: Confirm the vulnerability with a boolean-based payload`,
          `[MOCK] Step 3: Determine the number of columns using ORDER BY`,
          `[MOCK] Step 4: Extract the flag using a UNION SELECT statement`,
          `[MOCK] Step 5: Submit the captured flag in CTF{...} format`
        ],
        payload: `[MOCK] ' UNION SELECT flag FROM secret_table--`,
        explanation: `[MOCK] This exploit works because the application fails to sanitize user input before including it in the database query, allowing an attacker to manipulate the SQL logic.`,
        prerequisites: [basicInfo.topic, 'Basic SQL knowledge', 'Web application basics']
      }
    ],
    educational_content: {
      what_is: `[MOCK] ${basicInfo.topic} is a security vulnerability that occurs when an attacker can inject malicious ${ctx.keywords[0]} into an application's input fields, causing unintended behavior.`,
      how_it_works: `[MOCK] The attack works by inserting special characters and keywords that break out of the intended data context and are interpreted as commands by the backend system.`,
      real_world_examples: [
        `[MOCK] Example 1: Login bypass using '${ctx.keywords[0]}' OR '1'='1`,
        `[MOCK] Example 2: Data exfiltration using UNION-based injection`
      ],
      prevention: `[MOCK] Prevention involves: (1) Input validation and sanitization, (2) Parameterized queries/prepared statements, (3) Principle of least privilege, (4) Web Application Firewalls (WAF).`,
      related_topics: ctx.keywords.slice(0, 3),
      references: [
        '[MOCK] OWASP Top 10',
        '[MOCK] NIST SP 800-115'
      ]
    }
  };
}

/**
 * Generate mock Quiz scenario game_content
 * @param {Object} basicInfo
 * @returns {Object} Quiz game_content
 */
function generateQuizContent(basicInfo) {
  const ctx = getTopicContext(basicInfo.topic);

  return {
    task_type: 'mcq',
    description: `[MOCK - LLM GENERATED] Which of the following best describes how ${basicInfo.topic} attacks work, and which defensive measure is MOST effective at preventing them? This question tests your understanding of ${ctx.mcq_topic} at the ${basicInfo.difficulty} level.`,
    hints: [
      {
        id: 1,
        level: 'guided',
        content: `[MOCK] Think about the root cause of ${basicInfo.topic}. What input validation or encoding technique would address it?`,
        suggested_cost: 5
      },
      {
        id: 2,
        level: 'detailed',
        content: `[MOCK] The correct answer relates to the principle of never trusting user input. Look for the option that involves server-side validation and proper encoding.`,
        suggested_cost: 10
      }
    ],
    options: [
      {
        id: 'A',
        text: `[MOCK] ${basicInfo.topic} attacks exploit improper input sanitization; the best defense is parameterized queries and output encoding.`,
        correct: true
      },
      {
        id: 'B',
        text: `[MOCK] ${basicInfo.topic} attacks only affect client-side code; using HTTPS is sufficient protection.`,
        correct: false
      },
      {
        id: 'C',
        text: `[MOCK] ${basicInfo.topic} can be prevented by simply increasing password complexity requirements.`,
        correct: false
      },
      {
        id: 'D',
        text: `[MOCK] ${basicInfo.topic} attacks are only possible on unencrypted connections and cannot occur over TLS.`,
        correct: false
      }
    ],
    correct_answer: 'A',
    feedback_templates: {
      correct: `[MOCK] Correct! You understand the core mechanism and defense for ${basicInfo.topic}. Great work!`,
      incorrect: `[MOCK] Not quite. Think about what makes ${basicInfo.topic} dangerous at the input/output boundary. Review the educational content for a detailed explanation.`,
      partial: `[MOCK] You're partially right, but consider the full picture of both the attack mechanism and the most effective defense.`,
      hint_used: `[MOCK] Good thinking to use a hint. Focus on the input validation aspect.`
    },
    max_score: 100
  };
}

/**
 * Main entry point: generate mock content based on scenario type
 * @param {'ctf' | 'quiz'} scenarioType
 * @param {Object} basicInfo - basic_info object from the scenario
 * @returns {Object} game_content
 */
function generateMockContent(scenarioType, basicInfo) {
  if (scenarioType === 'ctf') {
    return generateCTFContent(basicInfo);
  } else if (scenarioType === 'quiz') {
    return generateQuizContent(basicInfo);
  }
  throw new Error(`Unsupported scenario type: ${scenarioType}`);
}

module.exports = { generateMockContent };
