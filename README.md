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
4. Adicione `APP_PASSWORD` (senha forte escolhida por você) e `SESSION_SECRET` (segredo aleatório longo) como variáveis privadas no painel do Render.\n5. Adicione `OPENAI_API_KEY` como variável privada no painel do Render.
5. Opcional: configure `OPENAI_MODEL` (padrão: `gpt-4.1-mini`).
6. Use `/health` para verificar o serviço.

O arquivo `render.yaml` descreve a configuração inicial para Blueprint.

## Limites e segurança
- O aplicativo não armazena imagens, mas a imagem é enviada ao provedor de IA para processamento quando o usuário autoriza.
- Não coloque a chave de API no frontend, no GitHub ou em mensagens.
- O serviço exige senha de acesso, usa cookie de sessão assinado (HttpOnly/SameSite), limita tentativas de login e limita requisições de análise por IP.\n- Configure `APP_PASSWORD` e `SESSION_SECRET` como segredos privados no Render; não os publique no GitHub.
- O áudio usa a síntese de voz do navegador/celular.
- Não há integração com o hardware GS4 MAX ou outro wearable nesta fase.
- O serviço de hospedagem e o uso da API podem gerar custos conforme o plano e consumo. Nenhum upgrade ou compra é realizado por este código.

## Próximas etapas
1. Publicar o serviço e configurar o segredo da API.
2. Testar em Android com HTTPS, câmera, análise e áudio.
3. Definir interfaces substituíveis para origem da imagem e saída de áudio.
4. Integrar SDK de óculos somente após documentação, hardware e autorização.

## Publicar com um clique no Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/leandrocsilvestre37-wq/Smart-Glass-Universal-)

Ao abrir, entre na sua conta Render, confira o serviço proposto e aprove a criação. Na etapa de configuração, informe a chave da API OpenAI no campo privado `OPENAI_API_KEY`; não coloque essa chave no GitHub nem a envie por mensagem. Depois acompanhe o primeiro deploy no painel Render.
