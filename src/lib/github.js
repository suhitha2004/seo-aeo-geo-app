/**
 * Normalizes user input for GitHub repository into owner, repo, fullName, and canonical URL.
 * Supports:
 * - 'Gokila-K2593/PulseA'
 * - 'https://github.com/Gokila-K2593/PulseA'
 * - 'https://github.com/Gokila-K2593/PulseA/'
 * - 'https://github.com/Gokila-K2593/PulseA.git'
 * - 'http://github.com/Gokila-K2593/PulseA'
 * - 'github.com/Gokila-K2593/PulseA'
 * - 'git@github.com:Gokila-K2593/PulseA.git'
 */
export function normalizeGithubRepo(input) {
    if (!input || typeof input !== 'string') return null;
    let clean = input.trim();
    clean = clean.split('?')[0].split('#')[0];
    clean = clean.replace(/\/+$/, '');
    clean = clean.replace(/\.git$/i, '');
    clean = clean.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '');
    clean = clean.replace(/^git@github\.com:/i, '');

    const parts = clean.split('/').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
        const owner = parts[0];
        const repo = parts[1];
        return {
            owner,
            repo,
            fullName: `${owner}/${repo}`,
            url: `https://github.com/${owner}/${repo}`,
        };
    }
    return null;
}
