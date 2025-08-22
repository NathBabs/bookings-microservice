import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { validationConfig } from './config/validation.config';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { apiReference } from '@scalar/nestjs-api-reference';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');

  // Swagger Setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Bookings Microservice')
    .setDescription('Microservice for handling bookings')
    .setVersion('1.0')
    .addTag(
      'Authentication',
      'User registration, login, and profile management',
    )
    .addTag('Bookings', 'CRUD operations for booking management')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth', // This name must match the name used in @ApiBearerAuth())
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  // SwaggerModule.setup('api', app, document);
  const dir = './public';

  // Ensure the directory exists
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  // Write the Swagger JSON to the public directory
  writeFileSync('./public/swagger.json', JSON.stringify(document));

  app.use(
    '/docs',
    apiReference({
      content: document,
      theme: 'saturn',
      layout: 'modern',
      defaultHttpClient: {
        targetKey: 'javascript',
        clientKey: 'fetch',
      },
      showSidebar: true,
      customCss:
        '--scalar-color-1: #121212; --scalar-color-2: #2a2a2a; --scalar-color-3: #8b5cf6;',
      searchHotKey: 'k',
      navigation: {
        title: 'Bookings Microservice',
      },
    }),
  );

  // Apply global validation pipe
  app.useGlobalPipes(validationConfig);

  app.useGlobalFilters(new GlobalExceptionFilter());

  const port = process.env.PORT ?? 3000;

  await app.listen(port).then(() => {
    console.log(`Application is running on 🌐: ${port}`);
    console.log(`Swagger UI 📋: http://localhost:${port}/docs`);
  });
}
bootstrap();
