import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const spec = JSON.parse(read('../src/lib/tesserafin-sdk/spec/openapi.json'));
const ticket = spec.paths['/WebSocket/Tickets']?.post;
const socket = read('../src/lib/tesserafin-sdk/connectionSocket.ts');
const failures = [];
if (
    ticket?.operationId !== 'MintWebSocketTicket' ||
    ticket.requestBody ||
    ticket.parameters?.length
) {
    failures.push(
        'POST /WebSocket/Tickets must be the parameterless MintWebSocketTicket operation'
    );
}
if (
    !spec.components.schemas.WebSocketTicketDto?.properties?.Value ||
    spec.components.securitySchemes.CustomAuthentication?.name !==
        'Authorization'
) {
    failures.push(
        'the ticket contract must return Value and use the Authorization header'
    );
}
if (
    !/new WebSocketTicketsApi\([\s\S]+?\.mintWebSocketTicket\(/.test(socket) ||
    !socket.includes(
        "target.searchParams.set('webSocketTicket', data.Value)"
    ) ||
    /ApiKey|api_key/.test(socket)
) {
    failures.push(
        'the socket must use the generated ticket operation and the ticket-only upgrade parameter'
    );
}
if (failures.length) {
    for (const failure of failures)
        console.error(`[verify:websocket-ticket-contract] ${failure}`);
    process.exitCode = 1;
} else {
    console.log('[verify:websocket-ticket-contract] PASS');
}
