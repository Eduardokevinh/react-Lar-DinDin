const { TextDecoder, TextEncoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

import { callGemini } from './App';

describe('callGemini', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return text from successful API call', async () => {
    const mockResponse = {
      json: jest.fn().mockResolvedValue({
        candidates: [
          {
            content: {
              parts: [{ text: 'Resposta de sucesso' }]
            }
          }
        ]
      })
    };
    global.fetch = jest.fn().mockResolvedValue(mockResponse);

    const result = await callGemini('Teste');
    expect(result).toBe('Resposta de sucesso');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Teste' }] }] })
    }));
  });

  it('should return fallback message if parsing fails', async () => {
    const mockResponse = {
      json: jest.fn().mockResolvedValue({})
    };
    global.fetch = jest.fn().mockResolvedValue(mockResponse);

    const result = await callGemini('Teste');
    expect(result).toBe('Erro na IA.');
  });

  it('should return connection error message on fetch failure', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

    const result = await callGemini('Teste');
    expect(result).toBe('Erro de conexão.');
  });
});
