#!/usr/bin/env node
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const COLORS = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  bold: '\x1b[1m',
};

function color(text: string, c: keyof typeof COLORS): string {
  return COLORS[c] + text + COLORS.reset;
}

function log(message: string): void {
  console.log(message);
}

const TEMPLATES = {
  minimal: {
    name: 'Minimal',
    description: 'Barebones starter',
  },
  'with-routing': {
    name: 'With Routing',
    description: 'File-based routing included',
  },
  'with-ssr': {
    name: 'With SSR',
    description: 'Server-side rendering + resumability',
  },
};

async function prompt(message: string, defaultValue?: string): Promise<string> {
  process.stdout.write(message + (defaultValue ? ` (${defaultValue})` : '') + ': ');
  
  return new Promise((resolve) => {
    process.stdin.once('data', (data) => {
      const input = data.toString().trim();
      resolve(input || defaultValue || '');
    });
  });
}

async function select(message: string, options: { value: string; name: string; description: string }[]): Promise<string> {
  log(message);
  options.forEach((opt, i) => {
    log(`  ${color(String(i + 1), 'cyan')}. ${color(opt.name, 'green')} - ${opt.description}`);
  });
  
  const answer = await prompt('Select', '1');
  const index = parseInt(answer) - 1;
  
  if (index >= 0 && index < options.length) {
    return options[index].value;
  }
  return options[0].value;
}

function copyDir(src: string, dest: string, replacements: Record<string, string> = {}): void {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, replacements);
    } else {
      let content = fs.readFileSync(srcPath, 'utf-8');
      
      for (const [key, value] of Object.entries(replacements)) {
        content = content.replace(new RegExp(key, 'g'), value);
      }
      
      fs.writeFileSync(destPath, content);
    }
  }
}

async function main(): Promise<void> {
  log('');
  log(color('  ███╗   ███╗██╗███╗   ██╗████████╗', 'magenta'));
  log(color('  ████╗ ████║██║████╗  ██║╚══██╔══╝', 'magenta'));
  log(color('  ██╔████╔██║██║██╔██╗ ██║   ██║   ', 'magenta'));
  log(color('  ██║╚██╔╝██║██║██║╚██╗██║   ██║   ', 'magenta'));
  log(color('  ██║ ╚═╝ ██║██║██║ ╚████║   ██║   ', 'magenta'));
  log(color('  ╚═╝     ╚═╝╚═╝╚═╝  ╚═══╝   ╚═╝   ', 'magenta'));
  log('');
  log(color('  Fine-grained Reactive UI', 'cyan'));
  log(color('  Sub-3KB runtime • Zero hydration', 'cyan'));
  log('');
  
  const args = process.argv.slice(2);
  let projectName = args[0];
  
  if (!projectName) {
    projectName = await prompt('Project name', 'untitled-app');
  }
  
  const targetDir = path.resolve(process.cwd(), projectName);
  
  if (fs.existsSync(targetDir)) {
    log(color(`Error: Directory "${projectName}" already exists`, 'yellow'));
    process.exit(1);
  }
  
  const template = await select(
    'Choose a template:',
    Object.entries(TEMPLATES).map(([value, { name, description }]) => ({
      value,
      name,
      description,
    }))
  );
  
  log('');
  log(color('Creating project...', 'cyan'));
  
  const templateDir = path.join(__dirname, '..', 'templates', template);
  
  if (!fs.existsSync(templateDir)) {
    log(color(`Error: Template "${template}" not found`, 'yellow'));
    process.exit(1);
  }
  
  const replacements: Record<string, string> = {
    '{{PROJECT_NAME}}': projectName,
  };
  
  copyDir(templateDir, targetDir, replacements);
  
  log('');
  log(color('✓', 'green') + ' Project created!');
  log('');
  log('Next steps:');
  log('');
  log(`  cd ${projectName}`);
  log(`  pnpm install`);
  log(`  pnpm dev`);
  log('');
  log(color('Happy coding!', 'cyan'));
  log('');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
