export const generateDockerFile=(nodeVersion='node:22-alpine', port=3000)=>{
    return `
# Install dependencies only when needed
FROM ${nodeVersion} AS deps
RUN mkdir -p /app
WORKDIR /app

COPY ./package.json .
COPY ./package-lock.json .

RUN npm i --force

# Rebuild the source code only when needed
FROM ${nodeVersion} AS builder
RUN mkdir -p /app
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY ./tsconfig.json .

COPY ./src ./src

RUN npm run build

# Production image, copy all the files and run
FROM ${nodeVersion} AS runner
RUN mkdir -p /app
WORKDIR /app


COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src          
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json

RUN npm install pm2 -g

EXPOSE ${port}
ENV PORT ${port}

ENTRYPOINT ["pm2-runtime", "dist/src/server/server.js", "-i", "max"]
`
}
