# UNIVERSAL AI GLASSES — MVP

Primeira prova de conceito: câmera do smartphone → backend → IA com visão → resposta por áudio no navegador.

## Estado do escopo
- Captura ou seleção de imagem no celular.
- Consentimento explícito antes do envio.
- Análise visual por API no backend (a chave nunca fica no navegador).
- Resposta textual e leitura em voz alta em português.
- Endpoint de saúde em `/health`.
- Imagens processadas em memória; o aplicativo não as grava em disco nem em banco de dados.

## Executar localmente
Requer Node.js 20 ou superior.

```bash
npm install
cp .env.example .env
# Preencha OPENAI_API_KEY no arquivo .env
npm start
```

Acesse http://localhost:3000.

## Publicar no Render
1. Crie um Web Service a partir deste repositório.
2. Build command: `npm install`
3. Start command: `npm start`
4. Adicione `OPENAI_API_KEY` como variável privada no painel do Render.
5. Opcional: configure `OPENAI_MODEL` (padrão: `gpt-4.1-mini`).
6. Use `/health` para verificar o serviço.

O arquivo `render.yaml` descreve a configuração inicial para Blueprint.

## Limites e segurança
- O aplicativo não armazena imagens, mas a imagem é enviada ao provedor de IA para processamento quando o usuário autoriza.
- Não coloque a chave de API no frontend, no GitHub ou em mensagens.
- O serviço inclui limite de tamanho e limitação básica de requisições por IP.
- O áudio usa a síntese de voz do navegador/celular.
- Não há integração com o hardware GS4 MAX ou outro wearable nesta fase.
- O serviço de hospedagem e o uso da API podem gerar custos conforme o plano e consumo. Nenhum upgrade ou compra é realizado por este código.

## Próximas etapas
1. Publicar o serviço e configurar o segredo da API.
2. Testar em Android com HTTPS, câmera, análise e áudio.
3. Definir interfaces substituíveis para origem da imagem e saída de áudio.
4. Integrar SDK de óculos somente após documentação, hardware e autorização.
