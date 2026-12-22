import type { InvoiceData } from './invoice-data';

export interface BritekCredentials {
  issuerNit: string;
  user: string;
  passwordHash: string;
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// El orden de las etiquetas es el que exige el servicio: no reordenar
const buildLine = (
  line: InvoiceData['lines'][number],
) => `          <wsin:DetallesDocumentoDTO>
            <wsin:Descripcion>${escape(line.description)}</wsin:Descripcion>
            <wsin:ValorUnitario>${line.unitValue}</wsin:ValorUnitario>
            <wsin:Cantidad>${line.quantity}</wsin:Cantidad>
            <wsin:CodigoDescuento></wsin:CodigoDescuento>
            <wsin:DescripcionDescuento></wsin:DescripcionDescuento>
            <wsin:PorcentajeDescuento>0</wsin:PorcentajeDescuento>
            <wsin:ImpuestoDetalle>
              <wsin:ImpuestoDetalle>
                <wsin:CodigoTipoImpuesto>01</wsin:CodigoTipoImpuesto>
                <wsin:BaseImpuesto>${line.base}</wsin:BaseImpuesto>
                <wsin:PorcentajeImpuesto>19.00</wsin:PorcentajeImpuesto>
                <wsin:ValorImpuesto>${line.tax}</wsin:ValorImpuesto>
              </wsin:ImpuestoDetalle>
            </wsin:ImpuestoDetalle>
            <wsin:Marca></wsin:Marca>
            <wsin:Modelo></wsin:Modelo>
            <wsin:EsExcluido>0</wsin:EsExcluido>
            <wsin:EsExcento>0</wsin:EsExcento>
            <wsin:EsBienCubierto>0</wsin:EsBienCubierto>
            <wsin:ValorDescuento>0</wsin:ValorDescuento>
            <wsin:ValorTotalDetalle>${line.base}</wsin:ValorTotalDetalle>
          </wsin:DetallesDocumentoDTO>
`;

export function buildRegisterXml(
  config: BritekCredentials,
  data: InvoiceData,
): string {
  const { customer } = data;
  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/" xmlns:wsin="http://schemas.datacontract.org/2004/07/WSIntermedio.DataContract" xmlns:arr="http://schemas.microsoft.com/2003/10/Serialization/Arrays">
  <soapenv:Header/>
  <soapenv:Body>
    <tem:RegistrarDocumento>
      <tem:Documento>
        <wsin:NitEmisor>${escape(config.issuerNit)}</wsin:NitEmisor>
        <wsin:UsuarioRegistro>${escape(config.user)}</wsin:UsuarioRegistro>
        <wsin:ContrasennaRegistro>${escape(config.passwordHash)}</wsin:ContrasennaRegistro>
        <wsin:CodigoPaisCliente>CO</wsin:CodigoPaisCliente>
        <wsin:CodigoDepartamento>${escape(customer.departmentCode)}</wsin:CodigoDepartamento>
        <wsin:CodigoCiudad>${escape(customer.cityCode)}</wsin:CodigoCiudad>
        <wsin:Direccion>${escape(customer.address)}</wsin:Direccion>
        <wsin:CodigoTipoPersona>${customer.personType}</wsin:CodigoTipoPersona>
        <wsin:CodigoTipoDocumento>01</wsin:CodigoTipoDocumento>
        <wsin:CodigoTipoIdentificacionCliente>${customer.identificationType}</wsin:CodigoTipoIdentificacionCliente>
        <wsin:NitAdquiriente>${escape(customer.identification)}</wsin:NitAdquiriente>
        <wsin:CodigoResponsabilidadFiscal>${customer.responsibility}</wsin:CodigoResponsabilidadFiscal>
        <wsin:CodigoTipoRegimen>${customer.regime}</wsin:CodigoTipoRegimen>
        <wsin:RazonSocialAdquiriente>${escape(customer.name)}</wsin:RazonSocialAdquiriente>
        <wsin:NombreContacto>${escape(customer.name)}</wsin:NombreContacto>
        <wsin:Telefono>${escape(customer.phone)}</wsin:Telefono>
        <wsin:Correo>${escape(customer.email)}</wsin:Correo>
        <wsin:CorreoCopia></wsin:CorreoCopia>
        <wsin:CodigoTipoOperacion>10</wsin:CodigoTipoOperacion>
        <wsin:Dias>0</wsin:Dias>
        <wsin:CodigoCondicionEntrega></wsin:CodigoCondicionEntrega>
        <wsin:CodigoMoneda>COP</wsin:CodigoMoneda>
        <wsin:NumeroFactura>${data.number}</wsin:NumeroFactura>
        <wsin:Observaciones>${escape(data.notes)}</wsin:Observaciones>
        <wsin:OrdenCompra></wsin:OrdenCompra>
        <wsin:NotaEntrada></wsin:NotaEntrada>
        <wsin:Remision></wsin:Remision>
        <wsin:TipoDescuento>0</wsin:TipoDescuento>
        <wsin:LlaveValor></wsin:LlaveValor>
        <wsin:Detalles>
${data.lines.map(buildLine).join('')}        </wsin:Detalles>
        <wsin:ConceptoAIU></wsin:ConceptoAIU>
        <wsin:ValorTotalBruto>${data.totals.base}</wsin:ValorTotalBruto>
        <wsin:ValorTotalImpuestos>${data.totals.tax}</wsin:ValorTotalImpuestos>
        <wsin:ValorTotalNeto>${data.totals.total}</wsin:ValorTotalNeto>
        <wsin:CodigoDivisa></wsin:CodigoDivisa>
        <wsin:FechaTRM></wsin:FechaTRM>
        <wsin:TRM>0</wsin:TRM>
        <wsin:NumeroDespacho></wsin:NumeroDespacho>
        <wsin:NumeroRecibido></wsin:NumeroRecibido>
        <wsin:CodigoDescuento></wsin:CodigoDescuento>
        <wsin:DescripcionDescuento></wsin:DescripcionDescuento>
        <wsin:PorcentajeDescuento>0</wsin:PorcentajeDescuento>
        <wsin:ValorTotalDescuento>0</wsin:ValorTotalDescuento>
        <wsin:FechaFacturaContingencia></wsin:FechaFacturaContingencia>
        <wsin:NumeroFacturaContingencia></wsin:NumeroFacturaContingencia>
        <wsin:NumeroNota></wsin:NumeroNota>
        <wsin:ConceptoNota>0</wsin:ConceptoNota>
      </tem:Documento>
    </tem:RegistrarDocumento>
  </soapenv:Body>
</soapenv:Envelope>`;
}

export function buildConsultXml(cufe: string): string {
  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">
  <soapenv:Header/>
  <soapenv:Body>
    <tem:ConsultaEstadoDocumento>
      <tem:Cufe>${escape(cufe)}</tem:Cufe>
    </tem:ConsultaEstadoDocumento>
  </soapenv:Body>
</soapenv:Envelope>`;
}
