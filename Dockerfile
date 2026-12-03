FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS compilacion
RUN npm ci
COPY frontend ./frontend
COPY shared ./shared
RUN npm run build

FROM base AS ejecucion
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
RUN npm ci --omit=dev
COPY backend/src ./backend/src
COPY backend/db ./backend/db
COPY shared ./shared
COPY --from=compilacion /app/frontend/dist ./frontend/dist
USER node
EXPOSE 3000
CMD ["node", "backend/src/servidor.ts"]
