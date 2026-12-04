"""Create local Umami secrets without overwriting configuration or printing values."""
from pathlib import Path
import os
import secrets

def main():
    target = Path(__file__).resolve().parent / '.env'
    if target.exists():
        raise SystemExit('Existing .env retained; no changes made.')
    values = {
        'POSTGRES_PASSWORD': secrets.token_hex(32),
        'APP_SECRET': secrets.token_hex(32),
        'TWO_FACTOR_ENCRYPTION_KEY': secrets.token_hex(32),
    }
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8', newline='\n') as stream:
        stream.write(''.join(key + '=' + value + '\n' for key, value in values.items()))
    print('Created private .env. Values are not printed. Nothing has been started.')

if __name__ == '__main__':
    main()
