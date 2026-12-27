import { expect, it } from 'vitest';
import { neverReached } from '#lib/server/services/mail';

it('tells a server never reached from a connection lost, when the message may have left', () => {
	expect(neverReached({ code: 'EDNS' })).toBe(true);
	expect(neverReached({ code: 'ESOCKET', syscall: 'connect' })).toBe(true);
	expect(neverReached({ code: 'ETIMEDOUT', timeoutType: 'CONNECT_TIMEOUT' })).toBe(true);
	expect(neverReached({ code: 'ETIMEDOUT', timeoutType: 'SOCKET_TIMEOUT' })).toBe(false);
	expect(neverReached({ code: 'ECONNECTION', command: 'CONN' })).toBe(false);
});
