import { readConsultResponse, readRegisterResponse } from './britek-response';

const register = (body: string) =>
  `<s:Envelope><s:Body><RegistrarDocumentoResult xmlns:a="x" xmlns:i="y">${body}</RegistrarDocumentoResult></s:Body></s:Envelope>`;

describe('readRegisterResponse', () => {
  it('registro aceptado con CUFE', () => {
    const xml = register(
      '<a:Cufe>abc123</a:Cufe><a:Mensaje>Documento Guardado Exitosamente</a:Mensaje><a:Resultado>true</a:Resultado>',
    );

    expect(readRegisterResponse(xml)).toEqual({
      kind: 'registered',
      cufe: 'abc123',
    });
  });

  it('número repetido', () => {
    const xml = register(
      '<a:Cufe/><a:Mensajes><b:ResponseDTO><b:Mensajes><c:string>#900001#El Documento Ya Existe en los registros de la DIAN.</c:string></b:Mensajes><b:Resultado>false</b:Resultado></b:ResponseDTO></a:Mensajes><a:Resultado>false</a:Resultado>',
    );

    expect(readRegisterResponse(xml)).toEqual({
      kind: 'exists',
      message: '#900001#El Documento Ya Existe en los registros de la DIAN.',
    });
  });

  it('Britek rechaza el envío con un mensaje', () => {
    const xml = register(
      '<a:Cufe i:nil="true"/><a:Mensaje>Usuario no encontrado en el Sistema.</a:Mensaje><a:Mensajes i:nil="true"/><a:Resultado>false</a:Resultado>',
    );

    expect(readRegisterResponse(xml)).toEqual({
      kind: 'refused',
      message: 'Usuario no encontrado en el Sistema.',
    });
  });

  it('algo que no es una respuesta de registro', () => {
    expect(readRegisterResponse('<html>Error 500</html>')).toEqual({
      kind: 'unknown',
    });
  });
});

describe('readConsultResponse', () => {
  it('en un rechazo guarda solo las reglas marcadas como Rechazo', () => {
    const xml =
      '<a:Codigo>89</a:Codigo><a:Descripcion>Documento devuelto</a:Descripcion><a:RespuestaDIAN><a:ErrorMessage><b:string>Regla: FAS07, Rechazo: IVA mal</b:string><b:string>Regla: FAJ43b, Notificación: nombre</b:string></a:ErrorMessage><a:StatusCode>89</a:StatusCode></a:RespuestaDIAN>';

    expect(readConsultResponse(xml)).toEqual({
      code: '89',
      message: 'Regla: FAS07, Rechazo: IVA mal',
    });
  });

  it('código intermedio con su descripción', () => {
    const xml =
      '<a:Codigo>30</a:Codigo><a:Descripcion>Se envi&#243; el archivo</a:Descripcion>';

    expect(readConsultResponse(xml)).toEqual({
      code: '30',
      message: 'Se envió el archivo',
    });
  });
});
